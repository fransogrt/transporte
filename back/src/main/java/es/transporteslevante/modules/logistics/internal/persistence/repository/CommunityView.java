package es.transporteslevante.modules.logistics.internal.persistence.repository;

import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.CommunityCode;

/**
 * Proyección de una comunidad: identidad y nombre.
 */
public record CommunityView(String code, String name) {

    AutonomousCommunity toCommunity() {
        return new AutonomousCommunity(new CommunityCode(code), name);
    }
}
