package es.transporteslevante.modules.logistics;

import java.util.ArrayList;
import java.util.List;

import org.hibernate.resource.jdbc.spi.StatementInspector;

/**
 * Recoge el SQL que prepara Hibernate en el hilo actual. Las pruebas de
 * integración lo registran como {@code hibernate.session_factory.statement_inspector};
 * Hibernate lo instancia, así que el estado es estático y de hilo.
 */
public final class SqlCollector implements StatementInspector {

    private static final ThreadLocal<List<String>> PENDING = new ThreadLocal<>();

    @Override
    public String inspect(String sql) {
        List<String> statements = PENDING.get();
        if (statements != null) {
            statements.add(sql);
        }
        return sql;
    }

    /** Ejecuta la acción y devuelve las sentencias SQL que preparó. */
    static List<String> record(Runnable action) {
        List<String> statements = new ArrayList<>();
        PENDING.set(statements);
        try {
            action.run();
        } finally {
            PENDING.remove();
        }
        return List.copyOf(statements);
    }
}
