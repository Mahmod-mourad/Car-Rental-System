package com.rafqio.carrental.feature.auth

import androidx.navigation.NavController
import androidx.navigation.NavGraphBuilder
import androidx.navigation.compose.composable
import androidx.navigation.compose.navigation
import androidx.navigation.toRoute
import com.rafqio.carrental.feature.auth.ui.LogInScreen
import com.rafqio.carrental.feature.auth.ui.RegisterScreen
import kotlinx.serialization.Serializable

/** The signed-out part of the app: login, and register next to it. */
@Serializable
data object AuthGraph

@Serializable
internal data class LogInRoute(
    val accountCreated: Boolean = false,
)

@Serializable
internal data object RegisterRoute

/**
 * A good login or register changes the session, and the app swaps this
 * whole graph out for the signed-in one, so nothing here navigates past it.
 */
fun NavGraphBuilder.authGraph(navController: NavController) {
    navigation<AuthGraph>(startDestination = LogInRoute()) {
        composable<LogInRoute> { entry ->
            LogInScreen(
                accountCreated = entry.toRoute<LogInRoute>().accountCreated,
                onRegister = { navController.navigate(RegisterRoute) },
            )
        }
        composable<RegisterRoute> {
            RegisterScreen(
                onLogIn = { accountCreated ->
                    // Plain "log in instead" goes back to the login screen as the person left it.
                    if (accountCreated || !navController.popBackStack()) {
                        navController.navigate(LogInRoute(accountCreated)) {
                            popUpTo<AuthGraph> { inclusive = false }
                            launchSingleTop = true
                        }
                    }
                },
            )
        }
    }
}
