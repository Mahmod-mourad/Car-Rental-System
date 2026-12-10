package com.rafqio.carrental.feature.health

import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import com.rafqio.carrental.feature.health.ui.HealthScreen
import kotlinx.serialization.Serializable

/** The server status screen, the home screen until the car list exists. */
fun NavGraphBuilder.healthScreen() {
    composable<HealthRoute> { HealthScreen() }
}

@Serializable
data object HealthRoute
