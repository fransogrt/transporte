package es.transporteslevante.modules.logistics.internal.domain.model;

import java.util.Objects;

import es.transporteslevante.modules.logistics.internal.domain.model.IneCode.CommunityCode;

public record AutonomousCommunity(CommunityCode code, String name) {

    public AutonomousCommunity {
        Objects.requireNonNull(code).requirePeninsular();
        name = TerritorialName.normalize(name);
    }

    public AutonomousCommunity rename(String name) {
        return new AutonomousCommunity(code, name);
    }
}
