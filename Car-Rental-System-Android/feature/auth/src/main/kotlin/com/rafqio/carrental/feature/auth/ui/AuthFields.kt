package com.rafqio.carrental.feature.auth.ui

import androidx.annotation.StringRes
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.input.KeyboardActionHandler
import androidx.compose.foundation.text.input.TextFieldLineLimits
import androidx.compose.foundation.text.input.TextFieldState
import androidx.compose.material3.OutlinedSecureTextField
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.Modifier
import androidx.compose.ui.autofill.ContentType
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.semantics.contentType
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.KeyboardType
import com.rafqio.carrental.feature.auth.R
import com.rafqio.carrental.feature.auth.domain.CredentialRules
import com.rafqio.carrental.feature.auth.domain.FieldProblem

@Composable
internal fun EmailField(
    value: String,
    problem: FieldProblem?,
    enabled: Boolean,
    modifier: Modifier = Modifier,
    onChange: (String) -> Unit,
) = AuthTextField(
    value = value,
    label = R.string.auth_email_label,
    problem = problem?.let { stringResource(it.emailText()) },
    enabled = enabled,
    onChange = onChange,
    keyboard =
        KeyboardOptions(
            autoCorrectEnabled = false,
            keyboardType = KeyboardType.Email,
            imeAction = ImeAction.Next,
        ),
    autofill = ContentType.EmailAddress,
    modifier = modifier,
)

/** [isNew] picks the autofill hint: a saved password at login, a new one at register. */
@Composable
internal fun PasswordField(
    value: String,
    problem: FieldProblem?,
    isNew: Boolean,
    enabled: Boolean,
    onChange: (String) -> Unit,
    onDone: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val field = rememberFieldFollowing(value, onChange)
    OutlinedSecureTextField(
        state = field,
        label = { Text(stringResource(R.string.auth_password_label)) },
        isError = problem != null,
        supportingText = problem?.let { { Text(passwordText(it)) } },
        enabled = enabled,
        keyboardOptions =
            KeyboardOptions(
                autoCorrectEnabled = false,
                keyboardType = KeyboardType.Password,
                imeAction = if (isNew) ImeAction.Next else ImeAction.Done,
            ),
        onKeyboardAction = { performDefault -> if (isNew) performDefault() else onDone() },
        modifier =
            modifier
                .fillMaxWidth()
                .semantics { contentType = if (isNew) ContentType.NewPassword else ContentType.Password },
    )
}

/** [onDone] given: the last field, whose keyboard button submits the form. */
@Composable
internal fun NameField(
    value: String,
    @StringRes label: Int,
    problem: FieldProblem?,
    enabled: Boolean,
    autofill: ContentType,
    onChange: (String) -> Unit,
    modifier: Modifier = Modifier,
    onDone: (() -> Unit)? = null,
) = AuthTextField(
    value = value,
    label = label,
    problem = problem?.let { stringResource(R.string.auth_problem_too_long, CredentialRules.NAME_MAX) },
    enabled = enabled,
    onChange = onChange,
    keyboard =
        KeyboardOptions(
            capitalization = KeyboardCapitalization.Words,
            imeAction = if (onDone == null) ImeAction.Next else ImeAction.Done,
        ),
    autofill = autofill,
    modifier = modifier,
    onKeyboardAction = onDone?.let { done -> KeyboardActionHandler { done() } },
)

@StringRes
private fun FieldProblem.emailText() =
    when (this) {
        FieldProblem.Required -> R.string.auth_problem_email_required
        FieldProblem.NotAnEmail, FieldProblem.TooShort, FieldProblem.TooLong -> R.string.auth_problem_email_shape
    }

@Composable
private fun passwordText(problem: FieldProblem) =
    when (problem) {
        FieldProblem.Required -> stringResource(R.string.auth_problem_password_required)
        FieldProblem.TooShort -> stringResource(R.string.auth_problem_too_short, CredentialRules.PASSWORD_MIN)
        FieldProblem.TooLong -> stringResource(R.string.auth_problem_too_long, CredentialRules.PASSWORD_MAX)
        // Never set on a password; the when stays exhaustive so a new problem kind gets a message.
        FieldProblem.NotAnEmail -> stringResource(R.string.auth_problem_password_required)
    }

@Composable
private fun AuthTextField(
    value: String,
    @StringRes label: Int,
    problem: String?,
    enabled: Boolean,
    onChange: (String) -> Unit,
    keyboard: KeyboardOptions,
    autofill: ContentType,
    modifier: Modifier,
    onKeyboardAction: KeyboardActionHandler? = null,
) {
    val field = rememberFieldFollowing(value, onChange)
    OutlinedTextField(
        state = field,
        label = { Text(stringResource(label)) },
        isError = problem != null,
        supportingText = problem?.let { { Text(it) } },
        enabled = enabled,
        lineLimits = TextFieldLineLimits.SingleLine,
        keyboardOptions = keyboard,
        onKeyboardAction = onKeyboardAction,
        modifier = modifier.fillMaxWidth().semantics { contentType = autofill },
    )
}

/**
 * The field's own text, starting from the ViewModel's value and reporting
 * every edit back. Plain remember, not rememberTextFieldState: that one is
 * saved in the instance Bundle, which can reach disk, and a password must
 * not. The ViewModel keeps the text across rotation; the field starts from it.
 *
 * Only text that differs from the last value reported is sent, so the
 * starting text isn't echoed back. The field follows the ViewModel one way:
 * if the ViewModel ever changed a value on its own (it clears the password
 * only after a login, when this screen is already gone), the field wouldn't
 * show it.
 */
@Composable
private fun rememberFieldFollowing(
    value: String,
    onChange: (String) -> Unit,
): TextFieldState {
    val field = remember { TextFieldState(value) }
    val latestOnChange by rememberUpdatedState(onChange)
    LaunchedEffect(field) {
        var known = value
        snapshotFlow { field.text.toString() }.collect { text ->
            if (text != known) {
                known = text
                latestOnChange(text)
            }
        }
    }
    return field
}
