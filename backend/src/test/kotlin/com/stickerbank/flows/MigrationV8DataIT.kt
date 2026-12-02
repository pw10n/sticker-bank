package com.stickerbank.flows

import org.assertj.core.api.Assertions.assertThat
import org.flywaydb.core.Flyway
import org.junit.jupiter.api.Test
import org.springframework.jdbc.core.simple.JdbcClient
import org.springframework.jdbc.datasource.DriverManagerDataSource
import org.testcontainers.junit.jupiter.Testcontainers
import org.testcontainers.mysql.MySQLContainer
import org.testcontainers.utility.DockerImageName

/** V8 over a V7 database that already holds data (TDD 6.10, 13). Uses its own throwaway MySQL container. */
@Testcontainers(disabledWithoutDocker = true)
class MigrationV8DataIT {
    @Test
    fun `V8 leaves the sharing switch on for a family that already has data, and an old settings UPDATE can't reset it`() {
        MySQLContainer(DockerImageName.parse("mysql:8.4")).use { mysql ->
            mysql.start()
            val dataSource = DriverManagerDataSource(mysql.jdbcUrl, mysql.username, mysql.password)
            fun flyway(target: String) = Flyway.configure().dataSource(dataSource).locations("classpath:db/migration").target(target).load()
            flyway("7").migrate()
            val jdbc = JdbcClient.create(dataSource)
            fun count(sql: String) = jdbc.sql(sql).query(Long::class.java).single()

            jdbc.sql(
                "UPDATE family_settings SET pin_hash = 'x', time_zone = 'America/Los_Angeles', parent_idle_timeout_sec = 600 WHERE id = 1",
            )
                .update()
            jdbc.sql(
                "INSERT INTO child (name, avatar_key, theme_color, position, created_at, updated_at, settled_through) " +
                    "VALUES ('Jane Doe', 'cat-face', '#FFB703', 1, NOW(3), NOW(3), '2026-10-14')",
            ).update()
            jdbc.sql(
                "INSERT INTO child (name, avatar_key, theme_color, position, created_at, updated_at, settled_through) " +
                    "VALUES ('John Doe', 'dog-face', '#219EBC', 2, NOW(3), NOW(3), '2026-10-14')",
            ).update()

            flyway("8").migrate()

            assertThat(count("SELECT COUNT(*) FROM family_settings")).isEqualTo(1)
            assertThat(count("SELECT child_sharing_enabled FROM family_settings WHERE id = 1")).isEqualTo(1)
            assertThat(
                count("SELECT COUNT(*) FROM family_settings WHERE time_zone = 'America/Los_Angeles' AND parent_idle_timeout_sec = 600"),
            )
                .isEqualTo(1)
            assertThat(count("SELECT COUNT(*) FROM child")).isEqualTo(2)

            // a pod still on V7 names its own columns only (TDD 6.10), so it leaves the switch alone
            jdbc.sql("UPDATE family_settings SET child_sharing_enabled = FALSE WHERE id = 1").update()
            jdbc.sql(
                "UPDATE family_settings SET time_zone = 'UTC', parent_idle_timeout_sec = 300, updated_at = NOW(3) WHERE id = 1",
            ).update()
            assertThat(count("SELECT child_sharing_enabled FROM family_settings WHERE id = 1")).isZero()
        }
    }
}
