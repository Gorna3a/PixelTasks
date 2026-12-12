package com.pixelcode.pixeltasks

import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.content.FileProvider
import java.io.File
import java.security.MessageDigest

object UpdateInstaller {
    @JvmStatic
    fun installApk(activity: android.app.Activity, apkPath: String, expectedPackageName: String, expectedSha256: String): String {
        val file = File(apkPath)
        if (!file.exists() || !file.isFile) {
            return "APK file not found"
        }
        if (file.length() <= 0L) {
            return "APK file is empty"
        }

        val pm = activity.packageManager
        val packageInfo = getPackageArchiveInfo(pm, apkPath)
            ?: return "Downloaded file is not a valid APK package"

        val actualPackage = packageInfo.packageName ?: ""
        if (actualPackage != expectedPackageName) {
            return "APK package name mismatch"
        }

        val certSha256s = getSigningCertSha256s(pm, apkPath)
        if (certSha256s.isEmpty()) {
            return "Could not verify APK signing certificate"
        }
        val expectedNormalized = expectedSha256.trim().lowercase()
        val matches = certSha256s.any { it == expectedNormalized }
        if (!matches) {
            return "APK signing certificate does not match installed app"
        }

        return try {
            // Android 8+ requires per-app "Install unknown apps" permission.
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !pm.canRequestPackageInstalls()) {
                val settingsIntent = Intent(
                    Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                    Uri.parse("package:${activity.packageName}")
                ).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                val canOpenSettings = settingsIntent.resolveActivity(pm) != null
                if (!canOpenSettings) {
                    return "permission_required_no_settings"
                }
                activity.startActivity(settingsIntent)
                return "permission_required"
            }

            val authority = "${activity.packageName}.fileprovider"
            val uri = FileProvider.getUriForFile(activity, authority, file)
            val intent = Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, "application/vnd.android.package-archive")
                addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                clipData = android.content.ClipData.newRawUri("APK", uri)
            }

            val canHandle = intent.resolveActivity(pm) != null
            if (!canHandle) {
                return "No package installer found on this device"
            }

            activity.startActivity(intent)
            "ok"
        } catch (e: Exception) {
            "Failed to launch installer: ${e.message ?: "unknown error"}"
        }
    }

    private fun getPackageArchiveInfo(pm: PackageManager, apkPath: String): PackageInfo? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                pm.getPackageArchiveInfo(
                    apkPath,
                    PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES.toLong())
                )
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNING_CERTIFICATES)
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun getSigningCertSha256s(pm: PackageManager, apkPath: String): List<String> {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val info = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    pm.getPackageArchiveInfo(
                        apkPath,
                        PackageManager.PackageInfoFlags.of(PackageManager.GET_SIGNING_CERTIFICATES.toLong())
                    )
                } else {
                    @Suppress("DEPRECATION")
                    pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNING_CERTIFICATES)
                } ?: return emptyList()

                val signingInfo = info.signingInfo ?: return emptyList()
                val signatures = if (signingInfo.hasMultipleSigners()) {
                    signingInfo.apkContentsSigners
                } else {
                    signingInfo.signingCertificateHistory
                }
                signatures.map { sha256Hex(it.toByteArray()) }
            } else {
                @Suppress("DEPRECATION")
                val info = pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNATURES) ?: return emptyList()
                @Suppress("DEPRECATION")
                val signatures = info.signatures ?: return emptyList()
                signatures.map { sha256Hex(it.toByteArray()) }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    private fun sha256Hex(bytes: ByteArray): String {
        val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
        return digest.joinToString("") { b -> "%02x".format(b) }
    }
}
