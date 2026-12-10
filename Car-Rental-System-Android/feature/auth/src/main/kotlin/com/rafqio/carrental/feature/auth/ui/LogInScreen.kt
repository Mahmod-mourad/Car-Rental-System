package com.rafqio.carrental.feature.auth.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.tooling.preview.PreviewLightDark
import androidx.hilt.lifecycle.viewmodel.compose.hiltViewModel
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import com.rafqio.carrental.core.designsystem.CarRentalTheme
import com.rafqio.carrental.feature.auth.R
import com.rafqio.carrental.feature.auth.domain.FieldProblem
import com.rafqio.carrental.feature.auth.presentation.LogInEvent
import com.rafqio.carrental.feature.auth.presentation.LogInUiState
import com.rafqio.carrental.feature.auth.presentation.LogInViewModel

@Composable
internal fun LogInScreen(
    accountCreated: Boolean,
    onRegister: () -> Unit,
    viewModel: LogInViewModel = hiltViewModel(),
) {
    val state by viewModel.state.collectAsStateWithLifecycle()
    LogInContent(state = state, accountCreated = accountCreated, onEvent = viewModel::onEvent, onRegister = onRegister)
}

@Composable
internal fun LogInContent(
    state: LogInUiState,
    accountCreated: Boolean,
    onEvent: (LogInEvent) -> Unit,
    onRegister: () -> Unit,
) = AuthLayout(title = R.string.auth_log_in_title) {
    if (accountCreated) {
        Text(stringResource(R.string.auth_account_created), color = MaterialTheme.colorScheme.primary)
    }
    val editable = !state.status.isBusy
    val emailFocus = remember { FocusRequester() }
    val passwordFocus = remember { FocusRequester() }
    FocusFirstProblem(
        state.failedChecks,
        listOf(
            state.emailProblem to emailFocus,
            state.passwordProblem to passwordFocus,
        ),
    )
    EmailField(state.email, state.emailProblem, editable, Modifier.focusRequester(emailFocus)) {
        onEvent(LogInEvent.EmailChanged(it))
    }
    PasswordField(
        value = state.password,
        problem = state.passwordProblem,
        isNew = false,
        enabled = editable,
        onChange = { onEvent(LogInEvent.PasswordChanged(it)) },
        onDone = { onEvent(LogInEvent.Submit) },
        modifier = Modifier.focusRequester(passwordFocus),
    )
    SubmitArea(state.status, R.string.auth_log_in_button) { onEvent(LogInEvent.Submit) }
    TextButton(onClick = onRegister, enabled = editable) { Text(stringResource(R.string.auth_go_register)) }
}

@PreviewLightDark
@Composable
private fun LogInEditingPreview() =
    CarRentalTheme {
        LogInContent(LogInUiState(email = "nour@example.com"), accountCreated = false, onEvent = {}, onRegister = {})
    }

@PreviewLightDark
@Composable
private fun LogInProblemsPreview() =
    CarRentalTheme {
        LogInContent(
            LogInUiState(
                emailProblem = FieldProblem.Required,
                passwordProblem = FieldProblem.Required,
            ),
            accountCreated = false,
            onEvent = {},
            onRegister = {},
        )
    }
