package architecture

import com.lemonappdev.konsist.api.Konsist
import com.lemonappdev.konsist.api.architecture.KoArchitectureCreator.assertArchitecture
import com.lemonappdev.konsist.api.architecture.Layer
import com.lemonappdev.konsist.api.verify.assertFalse
import com.lemonappdev.konsist.api.verify.assertTrue
import org.junit.jupiter.api.Test

/**
 * The five layers from ~/.claude/standards/architecture.md, as the app has them,
 * checked on every import. This plays the role .dependency-cruiser.cjs plays in
 * backend-node: a layer violation fails the Stop hook and CI, not a review.
 *
 *   ui  ->  presentation  ->  usecase  ->  domain
 *                               |
 *                             data  ->  (Retrofit, Room, DataStore)
 *
 * Layout this assumes, inside every feature module:
 *   <base>.feature.<name>.ui            Composables
 *   <base>.feature.<name>.presentation  ViewModels, UiState, UiEvent
 *   <base>.feature.<name>.usecase       one class per use-case
 *   <base>.feature.<name>.domain        pure Kotlin: models, rules, repository interfaces
 *   <base>.feature.<name>.data          repository impls, DTOs, mappers, Retrofit services, DAOs
 *
 * If a rule is wrong for a real case, fix it here and in claude-stacks, not
 * with a suppression.
 */
class LayerRulesTest {

    private val production = Konsist.scopeFromProduction()

    @Test
    fun `layers only call down`() {
        production.assertArchitecture {
            val ui = Layer("UI", "..feature..ui..")
            val presentation = Layer("Presentation", "..feature..presentation..")
            val useCase = Layer("UseCase", "..feature..usecase..")
            val domain = Layer("Domain", "..feature..domain..")
            val data = Layer("Data", "..feature..data..")

            ui.dependsOn(presentation, domain)
            presentation.dependsOn(useCase, domain)
            useCase.dependsOn(domain)
            data.dependsOn(domain)
            domain.dependsOnNothing()
        }
    }

    @Test
    fun `domain is plain Kotlin`() {
        production.files
            .filter { it.packagee?.name?.contains(".domain") == true }
            .assertFalse(additionalMessage = "domain/ must not import Android, HTTP, JSON, or a database") { file ->
                file.imports.any { import ->
                    FRAMEWORK_PREFIXES.any { import.name.startsWith(it) }
                }
            }
    }

    @Test
    fun `only the data layer touches Retrofit, Room, OkHttp, or serialization`() {
        production.files
            .filter { it.packagee?.name?.contains(".data") != true }
            .filter { it.packagee?.name?.contains(".core.") != true }
            .assertFalse(additionalMessage = "move this call into a repository in data/") { file ->
                file.imports.any { import -> DATA_ONLY_PREFIXES.any { import.name.startsWith(it) } }
            }
    }

    @Test
    fun `view models expose state, not mutable state`() {
        production.classes()
            .filter { it.name.endsWith("ViewModel") }
            .flatMap { it.properties() }
            .filter { it.hasPublicOrDefaultModifier }
            .assertFalse(additionalMessage = "expose StateFlow, keep MutableStateFlow private") {
                it.type?.name?.startsWith("Mutable") == true
            }
    }

    @Test
    fun `use cases have one public entry point`() {
        production.classes()
            .filter { it.resideInPackage("..usecase..") }
            .assertTrue(additionalMessage = "a use case is one operator fun invoke") { useCase ->
                val public = useCase.functions().filter { it.hasPublicOrDefaultModifier }
                public.size == 1 && public.single().name == "invoke"
            }
    }

    @Test
    fun `nothing in a feature is public except its navigation entry`() {
        production.classes()
            .filter { it.resideInPackage("..feature..") }
            .filterNot { it.name.endsWith("Navigation") || it.name.endsWith("Route") }
            .assertFalse(additionalMessage = "make it internal; other features use this one through its Navigation file") {
                it.hasPublicOrDefaultModifier
            }
    }

    private companion object {
        val FRAMEWORK_PREFIXES = listOf(
            "android.", "androidx.", "retrofit2.", "okhttp3.", "kotlinx.serialization.",
            "com.google.gson.", "dagger.", "javax.inject.", "kotlinx.coroutines.Dispatchers",
        )
        val DATA_ONLY_PREFIXES = listOf(
            "retrofit2.", "okhttp3.", "androidx.room.", "androidx.datastore.", "kotlinx.serialization.json.",
        )
    }
}
