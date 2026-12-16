// CLEAN cases: ordinary Spanish texts with no personal data, full of capitalised places,
// institutions, laws, brands and title-case headings. Everything masked here is a false positive.
// Written after the INE lexicon was added. First run: 4 false positives in 567 words (two public
// bodies, "Monte Naranco", "Palacio de la Magdalena"); fixed afterwards, see the README.

export const CLEAN: Array<{ name: string; text: string }> = [
  {
    name: "noticia-economia",
    text: `El Banco de España revisa al alza el crecimiento del PIB

El Banco de España ha elevado su previsión de crecimiento para 2025 hasta el 2,6 %, según el informe trimestral presentado este martes en Madrid. La institución destaca el buen comportamiento del turismo en Canarias, Baleares y la Costa del Sol, así como la recuperación de la inversión en Castilla y León y Castilla-La Mancha.

El Ministerio de Economía, Comercio y Empresa considera que la Reforma Laboral y los fondos Next Generation EU han sostenido el empleo. La Comisión Europea, por su parte, mantiene la recomendación de reducir el déficit por debajo del 3 % antes de 2026. Fuentes de la CNMV y del Instituto Nacional de Estadística (INE) confirmaron los datos.`,
  },
  {
    name: "guia-tramites",
    text: `Cómo solicitar el Ingreso Mínimo Vital

1. Accede a la Sede Electrónica de la Seguridad Social con certificado digital, Cl@ve o usuario y contraseña.
2. Rellena el formulario y adjunta el Certificado de Empadronamiento expedido por tu Ayuntamiento.
3. Si vives en la Comunidad de Madrid, en Andalucía o en la Región de Murcia, puedes pedir cita previa en cualquier Centro de Atención e Información de la Seguridad Social (CAISS).

Plazo de resolución: seis meses. Si no recibes respuesta, la solicitud se entiende desestimada (silencio negativo). Puedes recurrir ante el Juzgado de lo Social o presentar una reclamación previa. Más información en el Boletín Oficial del Estado (BOE) y en la Agencia Tributaria.`,
  },
  {
    name: "texto-legal",
    text: `Artículo 18. Derecho al honor, a la intimidad personal y familiar y a la propia imagen.

Según la Constitución Española y la Ley Orgánica 3/2018, de Protección de Datos Personales y garantía de los derechos digitales, el Reglamento General de Protección de Datos (RGPD) se aplica a cualquier Responsable del Tratamiento establecido en la Unión Europea. La Agencia Española de Protección de Datos (AEPD) puede imponer multas de hasta 20 millones de euros.

Disposición Adicional Primera. Medidas de Seguridad en el ámbito del Sector Público. El Esquema Nacional de Seguridad incluirá las medidas que deban implantarse en caso de tratamiento de datos personales.`,
  },
  {
    name: "viaje-cultura",
    text: `Ruta de cuatro días por el norte

Día 1: Santiago de Compostela. Visita a la Catedral, la Plaza del Obradoiro y el Mercado de Abastos. Por la tarde, paseo por la Alameda.
Día 2: Oviedo y Gijón. Sidrería en la calle Gascona y subida al Monte Naranco para ver Santa María del Naranco y San Miguel de Lillo.
Día 3: Santander y Santillana del Mar. Neocueva de Altamira y Palacio de la Magdalena.
Día 4: Bilbao. Museo Guggenheim, Casco Viejo y Puente Colgante de Portugalete. Vuelta en Alsa o Renfe desde la Estación de Abando.

Consejo: en Semana Santa y en el Puente de la Constitución hay que reservar con antelación. El Camino de Santiago atraviesa varias de estas ciudades.`,
  },
  {
    name: "acta-reunion-sin-datos",
    text: `ACTA DE LA REUNIÓN DEL COMITÉ DE DIRECCIÓN

Asistentes: Dirección General, Dirección Financiera, Recursos Humanos y Departamento Jurídico.

Primero. Se aprueba el Plan Estratégico 2025-2027 y el presupuesto del Área Comercial.
Segundo. Recursos Humanos presenta la Encuesta de Clima Laboral: la participación sube al 78 %.
Tercero. El Departamento Jurídico informa sobre la adaptación a la Directiva Europea de Diligencia Debida y a la nueva Ley de Información No Financiera.
Cuarto. Ruegos y Preguntas: se propone celebrar la próxima reunión en la Sala Mayor, el Lunes de Pascua no es festivo en Madrid pero sí en Valencia y Cataluña.

Sin más asuntos que tratar, se levanta la sesión.`,
  },
];
