package com.stickerbank.family

import com.stickerbank.common.AppVersion
import com.stickerbank.common.FamilyClock
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.stereotype.Service
import java.time.Clock
import java.time.LocalDateTime

@Service
class BootstrapService(
    private val jdbc: JdbcClient,
    private val clock: Clock,
    private val familyClock: FamilyClock,
    private val appVersion: AppVersion,
) {
    private data class BootstrapRow(
        val setupRequired: Boolean,
        val timeZone: String,
        val parentIdleTimeoutSeconds: Int,
        val childSharingEnabled: Boolean,
    )

    fun bootstrap(): BootstrapDto {
        val row = jdbc.sql(
            "SELECT pin_hash IS NULL AS setup_required, time_zone, parent_idle_timeout_sec, child_sharing_enabled " +
                "FROM family_settings WHERE id = 1",
        )
            .query { rs, _ ->
                BootstrapRow(
                    rs.getBoolean("setup_required"),
                    rs.getString("time_zone"),
                    rs.getInt("parent_idle_timeout_sec"),
                    rs.getBoolean("child_sharing_enabled"),
                )
            }
            .single()
        val children = jdbc.sql(
            "SELECT id, name, avatar_key, theme_color, position FROM child WHERE archived_at IS NULL ORDER BY position, id",
        ).query { rs, _ ->
            ChildSummaryDto(
                rs.getLong("id"),
                rs.getString("name"),
                rs.getString("avatar_key"),
                rs.getString("theme_color"),
                rs.getInt("position"),
            )
        }.list()
        val pending = jdbc.sql("SELECT COUNT(*) FROM prize_request WHERE status = 'PENDING'").query(Int::class.java).single()
        return BootstrapDto(
            setupRequired = row.setupRequired,
            today = familyClock.today(),
            nextDayStartsAt = familyClock.nextDayStartsAt(),
            serverTime = clock.instant(),
            timeZone = row.timeZone,
            children = children,
            pendingPrizeRequestCount = pending,
            parentIdleTimeoutSeconds = row.parentIdleTimeoutSeconds,
            childSharingEnabled = row.childSharingEnabled,
            appVersion = appVersion.value,
        )
    }
}

@Service
class FamilySettingsService(private val jdbc: JdbcClient, private val clock: Clock) {
    fun get(): SettingsDto {
        val lastReset = jdbc.sql("SELECT reset_at, admin_name FROM pin_reset_log ORDER BY reset_at DESC, id DESC LIMIT 1")
            .query { rs, _ -> PinResetDto(utc(rs.getObject("reset_at", LocalDateTime::class.java)), rs.getString("admin_name")) }
            .optional().orElse(null)
        return jdbc.sql(
            "SELECT time_zone, parent_idle_timeout_sec, child_sharing_enabled, pin_set_at FROM family_settings WHERE id = 1",
        ).query {
                rs,
                _,
            ->
            SettingsDto(
                rs.getString("time_zone"),
                rs.getInt("parent_idle_timeout_sec"),
                rs.getBoolean("child_sharing_enabled"),
                rs.getObject("pin_set_at", LocalDateTime::class.java)?.let { utc(it) },
                lastReset,
            )
        }.single()
    }

    fun update(request: SettingsUpdateRequest): SettingsDto {
        requireIanaZone("timeZone", request.timeZone)
        // an absent switch keeps the stored value, so an older PWA saving the time zone can't turn sharing back on (TDD 7.14)
        jdbc.sql(
            "UPDATE family_settings SET time_zone = ?, parent_idle_timeout_sec = ?, " +
                "child_sharing_enabled = COALESCE(?, child_sharing_enabled), updated_at = ? WHERE id = 1",
        ).params(
            listOf<Any?>(request.timeZone, request.parentIdleTimeoutSeconds, request.childSharingEnabled, utc(clock.instant())),
        ).update()
        return get()
    }
}
