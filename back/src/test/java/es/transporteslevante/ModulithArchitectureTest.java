package es.transporteslevante;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModule;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.core.NamedInterface;

import es.transporteslevante.modules.accounting.AccountingExternal;
import es.transporteslevante.modules.identity.IdentityExternal;
import es.transporteslevante.modules.logistics.LogisticsExternal;
import es.transporteslevante.modules.sales.SalesExternal;

/**
 * Verifica el modelo modular de Spring Modulith sin arrancar un contexto de Spring
 * ni conectar una base de datos: comprueba el conjunto exacto de módulos
 * descubiertos, sus paquetes base, la pertenencia de los contratos públicos y de
 * los paquetes dto, y ejecuta la verificación general de límites de Modulith.
 *
 * Esta prueba no acredita reglas del grafo de dependencias ni de
 * infraestructura: esas restricciones no están configuradas todavía. Las
 * reglas de capas del catálogo territorial las comprueba
 * CatalogArchitectureTest, con ArchUnit.
 */
class ModulithArchitectureTest {

	private final ApplicationModules modules = ApplicationModules.of(TransporteApplication.class);

	@Test
	void descubreExactamenteLosCuatroModulos() {
		Set<String> identifiers = modules.stream()
				.map(module -> module.getIdentifier().toString())
				.collect(Collectors.toCollection(HashSet::new));

		assertEquals(Set.of("accounting", "identity", "logistics", "sales"), identifiers,
				"Modulith debe descubrir únicamente los cuatro módulos de negocio; "
						+ "el contenedor físico modules/ no es un módulo");
	}

	@Test
	void cadaModuloSeAsociaASuPaqueteBajoModules() {
		Map<String, String> basePackages = modules.stream()
				.collect(Collectors.toMap(
						module -> module.getIdentifier().toString(),
						module -> module.getBasePackage().getName()));

		assertEquals(Map.of(
				"identity", "es.transporteslevante.modules.identity",
				"logistics", "es.transporteslevante.modules.logistics",
				"sales", "es.transporteslevante.modules.sales",
				"accounting", "es.transporteslevante.modules.accounting"), basePackages);
	}

	@Test
	void losContratosPublicosPertenecenASuModulo() {
		assertEquals(Optional.of("identity"), identifierOf(IdentityExternal.class));
		assertEquals(Optional.of("logistics"), identifierOf(LogisticsExternal.class));
		assertEquals(Optional.of("sales"), identifierOf(SalesExternal.class));
		assertEquals(Optional.of("accounting"), identifierOf(AccountingExternal.class));
	}

	@Test
	void cadaModuloDeclaraLaInterfazNombradaDto() {
		for (String name : Set.of("identity", "logistics", "sales", "accounting")) {
			ApplicationModule module = modules.getModuleByName(name)
					.orElseThrow(() -> new AssertionError("No existe el módulo " + name));

			Optional<NamedInterface> dto = module.getNamedInterfaces().getByName("dto");

			assertTrue(dto.isPresent() && dto.get().isNamed(),
					"El módulo " + name + " debe declarar la interfaz nombrada dto con @NamedInterface");
		}
	}

	@Test
	void verificaLosLimitesGeneralesDeModulith() {
		modules.verify();
	}

	private Optional<String> identifierOf(Class<?> type) {
		return modules.getModuleByType(type)
				.map(module -> module.getIdentifier().toString());
	}
}
