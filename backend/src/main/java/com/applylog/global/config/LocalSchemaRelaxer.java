package com.applylog.global.config;

import java.sql.SQLException;
import java.util.List;

import javax.sql.DataSource;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

@Component
@Profile("local")
public class LocalSchemaRelaxer implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(LocalSchemaRelaxer.class);

    private final DataSource dataSource;
    private final JdbcTemplate jdbc;

    public LocalSchemaRelaxer(DataSource dataSource, JdbcTemplate jdbc) {
        this.dataSource = dataSource;
        this.jdbc = jdbc;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        if (!isMySql()) return;
        addColumnIfMissing("applications", "temporary_title", "varchar(255) NULL");
        relaxNullable(List.of(
                column("job_postings", "title"),
                column("job_postings", "position"),
                column("job_postings", "recruitment_deadline_at"),
                column("applications", "job_posting_id"),
                column("applications", "application_year"),
                column("applications", "half"),
                column("applications", "employment_type"),
                column("applications", "status"),
                column("cover_letter_questions", "content")
        ));
    }

    private boolean isMySql() throws SQLException {
        try (var connection = dataSource.getConnection()) {
            return connection.getMetaData().getDatabaseProductName().toLowerCase().contains("mysql");
        }
    }

    private void addColumnIfMissing(String table, String column, String definition) throws SQLException {
        if (columnMetadata(table, column) != null) return;
        jdbc.execute("alter table " + table + " add column " + column + " " + definition);
        log.info("Relaxed local schema by adding {}.{}.", table, column);
    }

    private void relaxNullable(List<ColumnRef> columns) throws SQLException {
        for (ColumnRef column : columns) {
            ColumnMetadata metadata = columnMetadata(column.table(), column.column());
            if (metadata == null || metadata.nullable()) continue;
            jdbc.execute("alter table " + column.table() + " modify column " + column.column() + " " + metadata.columnType() + " null");
            log.info("Relaxed local schema nullability for {}.{}.", column.table(), column.column());
        }
    }

    private ColumnMetadata columnMetadata(String table, String column) {
        return jdbc.query("""
                select column_type, is_nullable
                from information_schema.columns
                where table_schema = database()
                  and table_name = ?
                  and column_name = ?
                """, (rs) -> {
            if (!rs.next()) return null;
            return new ColumnMetadata(rs.getString("column_type"), "YES".equalsIgnoreCase(rs.getString("is_nullable")));
        }, table, column);
    }

    private ColumnRef column(String table, String column) {
        return new ColumnRef(table, column);
    }

    private record ColumnRef(String table, String column) {
    }

    private record ColumnMetadata(String columnType, boolean nullable) {
    }
}
