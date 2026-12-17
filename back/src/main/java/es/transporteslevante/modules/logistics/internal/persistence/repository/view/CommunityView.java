package es.transporteslevante.modules.logistics.internal.persistence.repository.view;

import es.transporteslevante.modules.logistics.internal.domain.model.AutonomousCommunity;
import es.transporteslevante.modules.logistics.internal.domain.model.value.IneCode.CommunityCode;

/**
 * Proyección de una comunidad: identidad y nombre.
 */
public record CommunityView(String code, String name) {

    public AutonomousCommunity toCommunity() {
        return new AutonomousCommunity(new CommunityCode(code), name);
    }
}
