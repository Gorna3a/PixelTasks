package com.pixelcode.pixeltasks

import android.content.Intent
import android.content.pm.PackageInfo
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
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
            return "APK signing certificate does not match the trusted release certificate"
        }

        val uri: Uri = try {
            FileProvider.getUriForFile(
                activity,
                activity.packageName + ".fileprovider",
                file
            )
        } catch (e: Exception) {
            return "Could not create installer URI: ${e.message ?: "unknown error"}"
        }

        val intent = Intent(Intent.ACTION_VIEW).apply {
            setDataAndType(uri, "application/vnd.android.package-archive")
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }

        return try {
            activity.startActivity(intent)
            "ok"
        } catch (e: Exception) {
            "Could not launch Android installer: ${e.message ?: "unknown error"}"
        }
    }

    private fun getPackageArchiveInfo(pm: PackageManager, apkPath: String): PackageInfo? {
        return try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNING_CERTIFICATES)
            } else {
                @Suppress("DEPRECATION")
                pm.getPackageArchiveInfo(apkPath, PackageManager.GET_SIGNATURES)
            }
        } catch (_: Exception) {
            null
        }
    }

    private fun getSigningCertSha256s(pm: PackageManager, apkPath: String): List<String> {
        return try {
            val info = getPackageArchiveInfo(pm, apkPath) ?: return emptyList()
            val certBytesList: List<ByteArray> = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                val signingInfo = info.signingInfo ?: return emptyList()
                if (signingInfo.hasMultipleSigners()) {
                    signingInfo.apkContentsSigners.map { it.toByteArray() }
                } else {
                    signingInfo.signingCertificateHistory?.map { it.toByteArray() }
                        ?: signingInfo.apkContentsSigners.map { it.toByteArray() }
                }
            } else {
                @Suppress("DEPRECATION")
                val signatures = info.signatures
                signatures?.map { it.toByteArray() } ?: emptyList()
            }
            certBytesList.map { bytes ->
                val digest = MessageDigest.getInstance("SHA-256").digest(bytes)
                digest.joinToString("") { b -> "%02x".format(b) }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }
}
