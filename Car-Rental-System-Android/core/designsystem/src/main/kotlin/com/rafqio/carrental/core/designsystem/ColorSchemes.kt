package com.rafqio.carrental.core.designsystem

import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme

// Layer 2: what each color is for. Dark is not inverted light: the same roles
// point at different primitives. ContrastTest checks every text and outline
// pair on every surface level. Every role a stock component reads is set
// here, so none falls back to Material's baseline purple.
//
// Where this differs from the web, it is on purpose:
// - Primary and error are one step darker in light (blue-700, red-700) and
//   error one step lighter in dark (red-300). The web's shades drop under
//   4.5:1 as text on the darker surface levels: a focused or failed text
//   field's label is drawn in them on the highest one.
// - Secondary text (onSurfaceVariant) is one step stronger than the web's
//   muted gray, because filled cards and text fields sit on the darker
//   surface levels, where the web's shade drops under 4.5:1.
// - The outline is darker than the web's border gray (1.2:1 on white): fine
//   for a divider (outlineVariant), too faint for a text field's edge.

internal val LightColors =
    lightColorScheme(
        primary = Blue700,
        onPrimary = White,
        primaryContainer = Blue100,
        onPrimaryContainer = Blue900,
        inversePrimary = Blue400,
        secondary = Gray700,
        onSecondary = White,
        secondaryContainer = Gray200,
        onSecondaryContainer = Gray900,
        tertiary = Slate600,
        onTertiary = White,
        tertiaryContainer = Slate100,
        onTertiaryContainer = Slate900,
        background = White,
        onBackground = Gray900,
        surface = White,
        onSurface = Gray900,
        surfaceVariant = Gray100,
        onSurfaceVariant = Gray600,
        surfaceDim = Gray200,
        surfaceBright = White,
        surfaceContainerLowest = White,
        surfaceContainerLow = Gray50,
        surfaceContainer = Gray100,
        surfaceContainerHigh = Gray150,
        surfaceContainerHighest = Gray200,
        inverseSurface = Gray900,
        inverseOnSurface = Gray50,
        error = Red700,
        onError = White,
        errorContainer = Red100,
        onErrorContainer = Red900,
        outline = Gray500,
        outlineVariant = Gray200,
    )

internal val DarkColors =
    darkColorScheme(
        primary = Blue400,
        onPrimary = Slate900,
        primaryContainer = Blue900,
        onPrimaryContainer = Blue100,
        inversePrimary = Blue600,
        secondary = Slate300,
        onSecondary = Slate900,
        secondaryContainer = Slate700,
        onSecondaryContainer = Slate50,
        tertiary = Slate400,
        onTertiary = Slate900,
        tertiaryContainer = Slate700,
        onTertiaryContainer = Slate50,
        background = Slate900,
        onBackground = Slate50,
        surface = Slate900,
        onSurface = Slate50,
        surfaceVariant = Slate800,
        onSurfaceVariant = Slate300,
        surfaceDim = Slate900,
        surfaceBright = Slate700,
        surfaceContainerLowest = Slate950,
        surfaceContainerLow = Slate850,
        surfaceContainer = Slate800,
        surfaceContainerHigh = Slate775,
        surfaceContainerHighest = Slate750,
        inverseSurface = Slate50,
        inverseOnSurface = Slate900,
        error = Red300,
        onError = Slate900,
        errorContainer = Red900,
        onErrorContainer = Red100,
        outline = Slate400,
        outlineVariant = Slate700,
    )
