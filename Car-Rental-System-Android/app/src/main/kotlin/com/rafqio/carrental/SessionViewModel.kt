package com.rafqio.carrental

import androidx.lifecycle.ViewModel
import com.rafqio.carrental.core.common.SessionRepository
import com.rafqio.carrental.core.common.SessionState
import dagger.hilt.android.lifecycle.HiltViewModel
import kotlinx.coroutines.flow.StateFlow
import javax.inject.Inject

/** The one thing the app's top level decides on: who is signed in. */
@HiltViewModel
internal class SessionViewModel
    @Inject
    constructor(
        sessions: SessionRepository,
    ) : ViewModel() {
        val state: StateFlow<SessionState> = sessions.state
    }
