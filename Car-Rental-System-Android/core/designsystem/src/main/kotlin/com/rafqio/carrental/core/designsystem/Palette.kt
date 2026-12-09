package com.rafqio.carrental.core.designsystem

import androidx.compose.ui.graphics.Color

// Layer 1: the palette, taken from the web app's globals.css: Tailwind's gray
// in light, slate in dark, as the web does. No meaning attached, and internal:
// screens use the semantic roles in MaterialTheme.colorScheme, never these.
// values/colors.xml repeats White, Slate900, and Blue600 for the launch
// window: change them together.

internal val White = Color(0xFFFFFFFF)

internal val Gray50 = Color(0xFFF9FAFB)
internal val Gray100 = Color(0xFFF3F4F6)

// Not a Tailwind step: halfway between gray-100 and gray-200, so the five
// surface levels each get their own tone.
internal val Gray150 = Color(0xFFECEDF0)
internal val Gray200 = Color(0xFFE5E7EB)
internal val Gray500 = Color(0xFF6B7280)
internal val Gray600 = Color(0xFF4B5563)
internal val Gray700 = Color(0xFF374151)
internal val Gray900 = Color(0xFF111827)

internal val Slate50 = Color(0xFFF8FAFC)
internal val Slate100 = Color(0xFFF1F5F9)
internal val Slate300 = Color(0xFFCBD5E1)
internal val Slate400 = Color(0xFF94A3B8)
internal val Slate600 = Color(0xFF475569)
internal val Slate700 = Color(0xFF334155)

// Not Tailwind steps: halfway between the neighbors, for the same reason.
internal val Slate750 = Color(0xFF283548)
internal val Slate775 = Color(0xFF232F41)
internal val Slate800 = Color(0xFF1E293B)
internal val Slate850 = Color(0xFF162032)
internal val Slate900 = Color(0xFF0F172A)
internal val Slate950 = Color(0xFF020617)

internal val Blue100 = Color(0xFFDBEAFE)
internal val Blue400 = Color(0xFF60A5FA)
internal val Blue600 = Color(0xFF2563EB)
internal val Blue700 = Color(0xFF1D4ED8)
internal val Blue900 = Color(0xFF1E3A8A)

internal val Red100 = Color(0xFFFEE2E2)
internal val Red300 = Color(0xFFFCA5A5)
internal val Red700 = Color(0xFFB91C1C)
internal val Red900 = Color(0xFF7F1D1D)
