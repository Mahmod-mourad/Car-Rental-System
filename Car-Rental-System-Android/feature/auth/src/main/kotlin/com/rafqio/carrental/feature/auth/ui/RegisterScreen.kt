package com.rafqio.carrental.feature.auth.ui

import androidx.activity.compose.BackHandler
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.tooling.preview.PreviewLightDark
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.rafqio.carrental.core.designsystem.CarRentalTheme
import com.rafqio.carrental.feature.auth.R
import com.rafqio.carrental.feature.auth.domain.FieldProblem
import com.rafqio.carrental.feature.auth.presentation.RegisterEffect
import com.rafqio.carrental.feature.auth.presentation.RegisterEvent
import com.rafqio.carrental.feature.auth.presentation.RegisterUiState
import com.rafqio.carrental.feature.auth.presentation.RegisterViewModel
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

/** [onLogIn] gets true when the account was just made and only needs a login. */
@Composable
internal fun RegisterScreen(
    onLogIn: (accountCreated: Boolean) -> Unit,
    viewModel: RegisterViewModel = hiltViewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    val latestOnLogIn by rememberUpdatedState(onLogIn)
    // Back can't cancel a registration midway: the account might be made
    // already, and the retry would then say the email is taken.
    BackHandler(enabled = state.status.isBusy) {}
    LaunchedEffect(viewModel) {
        // Main.immediate resumes right after receive, with no dispatch in
        // between where a rotation could cancel the collector and drop it.
        withContext(Dispatchers.Main.immediate) {
            viewModel.effects.collect { effect ->
                when (effect) {
                    is RegisterEffect.GoToLogIn -> latestOnLogIn(effect.accountCreated)
                }
            }
        }
    }
    RegisterContent(state = state, onEvent = viewModel::onEvent, onLogIn = { latestOnLogIn(false) })
}

@Composable
internal fun RegisterContent(
    state: RegisterUiState,
    onEvent: (RegisterEvent) -> Unit,
    onLogIn: () -> Unit,
) = AuthLayout(title = R.string.auth_register_title) {
    val editable = !state.status.isBusy
    val focus = remember { RegisterFocus() }
    FocusFirstProblem(
        state.failedChecks,
        listOf(
            state.emailProblem to focus.email,
            state.passwordProblem to focus.password,
            state.firstNameProblem to focus.firstName,
            state.lastNameProblem to focus.lastName,
        ),
    )
    EmailField(state.email, state.emailProblem, editable, Modifier.focusRequester(focus.email)) {
        onEvent(RegisterEvent.EmailChanged(it))
    }
    PasswordField(
        value = state.password,
        problem = state.passwordProblem,
        isNew = true,
        enabled = editable,
        onChange = { onEvent(RegisterEvent.PasswordChanged(it)) },
        onDone = {},
        modifier = Modifier.focusRequester(focus.password),
    )
    NameFields(state, editable, onEvent, focus)
    SubmitArea(state.status, R.string.auth_register_button) { onEvent(RegisterEvent.Submit) }
    TextButton(onClick = onLogIn, enabled = editable) { Text(stringResource(R.string.auth_go_log_in)) }
}

/** First and last name; the last one's keyboard button submits the form. */
@Composable
private fun NameFields(
    state: RegisterUiState,
    editable: Boolean,
    onEvent: (RegisterEvent) -> Unit,
    focus: RegisterFocus,
) {
    NameField(
        value = state.firstName,
        label = R.string.auth_first_name_label,
        problem = state.firstNameProblem,
        enabled = editable,
        autofill = ContentType.PersonFirstName,
        onChange = { onEvent(RegisterEvent.FirstNameChanged(it)) },
        modifier = Modifier.focusRequester(focus.firstName),
    )
    NameField(
        value = state.lastName,
        label = R.string.auth_last_name_label,
        problem = state.lastNameProblem,
        enabled = editable,
        autofill = ContentType.PersonLastName,
        onChange = { onEvent(RegisterEvent.LastNameChanged(it)) },
        modifier = Modifier.focusRequester(focus.lastName),
        onDone = { onEvent(RegisterEvent.Submit) },
    )
}

private class RegisterFocus {
    val email = FocusRequester()
    val password = FocusRequester()
    val firstName = FocusRequester()
    val lastName = FocusRequester()
}

@PreviewLightDark
@Composable
private fun RegisterEditingPreview() = CarRentalTheme { RegisterContent(RegisterUiState(), onEvent = {}, onLogIn = {}) }

@PreviewLightDark
@Composable
private fun RegisterProblemsPreview() =
    CarRentalTheme {
        RegisterContent(
            RegisterUiState(
                email = "nour",
                emailProblem = FieldProblem.NotAnEmail,
                passwordProblem = FieldProblem.TooShort,
            ),
            onEvent = {},
            onLogIn = {},
        )
    }
