package com.rafqio.carrental.feature.auth.presentation

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.rafqio.carrental.core.common.Result
import com.rafqio.carrental.feature.auth.domain.CredentialRules
import com.rafqio.carrental.feature.auth.domain.NewAccount
import com.rafqio.carrental.feature.auth.domain.RegisterOutcome
import com.rafqio.carrental.feature.auth.usecase.RegisterUseCase
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.receiveAsFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import javax.inject.Inject

/**
 * A kept registration changes the session and navigation follows it. The
 * one case the session can't show, an account made but not kept, comes out
 * as a [RegisterEffect].
 */
@HiltViewModel
internal class RegisterViewModel
    @Inject
    constructor(
        private val register: RegisterUseCase,
    ) : ViewModel() {
        private val mutableState = MutableStateFlow(RegisterUiState())
        val state: StateFlow<RegisterUiState> = mutableState.asStateFlow()

        private val effectChannel = Channel<RegisterEffect>(Channel.BUFFERED)
        val effects: Flow<RegisterEffect> = effectChannel.receiveAsFlow()

        fun onEvent(event: RegisterEvent) {
            when (event) {
                is RegisterEvent.EmailChanged ->
                    mutableState.update { it.copy(email = event.value, emailProblem = null).edited() }
                is RegisterEvent.PasswordChanged ->
                    mutableState.update { it.copy(password = event.value, passwordProblem = null).edited() }
                is RegisterEvent.FirstNameChanged ->
                    mutableState.update { it.copy(firstName = event.value, firstNameProblem = null).edited() }
                is RegisterEvent.LastNameChanged ->
                    mutableState.update { it.copy(lastName = event.value, lastNameProblem = null).edited() }
                RegisterEvent.Submit -> submit()
            }
        }

        private fun submit() {
            val form = mutableState.value
            if (form.status.isBusy) return
            val checked = form.withProblems()
            if (checked.hasProblems()) {
                mutableState.value = checked.copy(failedChecks = form.failedChecks + 1).edited()
                return
            }
            mutableState.update { it.copy(status = FormStatus.Submitting) }
            viewModelScope.launch {
                val account = NewAccount(form.email, form.password, form.firstName, form.lastName)
                val result =
                    withWakeHint(onWaking = { mutableState.update { it.copy(status = FormStatus.Waking) } }) {
                        register(account)
                    }
                mutableState.update {
                    when (result) {
                        is Result.Success -> it.copy(password = "", status = FormStatus.Editing)
                        is Result.Failure -> it.copy(status = FormStatus.Failed(result.error.registerMessage()))
                    }
                }
                if (result is Result.Success && result.value == RegisterOutcome.CreatedLogInNeeded) {
                    effectChannel.send(RegisterEffect.GoToLogIn(accountCreated = true))
                }
            }
        }

        private fun RegisterUiState.withProblems() =
            copy(
                emailProblem = CredentialRules.email(email),
                passwordProblem = CredentialRules.newPassword(password),
                firstNameProblem = CredentialRules.name(firstName),
                lastNameProblem = CredentialRules.name(lastName),
            )

        private fun RegisterUiState.edited() = copy(status = status.cleared())

        private fun RegisterUiState.hasProblems() =
            listOf(emailProblem, passwordProblem, firstNameProblem, lastNameProblem).any { it != null }
    }
