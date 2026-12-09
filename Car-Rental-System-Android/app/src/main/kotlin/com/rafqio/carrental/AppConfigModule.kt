package com.rafqio.carrental

import com.rafqio.carrental.core.network.ApiConfig
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent

/** The values that differ per build type, handed to the modules that need them. */
@Module
@InstallIn(SingletonComponent::class)
object AppConfigModule {
    @Provides
    fun apiConfig(): ApiConfig = ApiConfig(baseUrl = BuildConfig.API_BASE_URL)
}
