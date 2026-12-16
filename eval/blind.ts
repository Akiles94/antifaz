// BLIND cases: written after the rules were finished. First run: 85.7 % coverage (36/42) and
// 89.3 % context (25/28). The failures (payslip "SURNAMES, NAME", Galician labels, "soy X" in calls,
// towns that start with a given name…) were then fixed with general rules and the INE lexicon, so
// these cases are no longer blind either: the README reports both numbers.
// All people, numbers and companies are invented.

import type { Case } from "./cases.ts";

export const BLIND: Case[] = [
  {
    name: "nomina",
    text: `RECIBO INDIVIDUAL JUSTIFICATIVO DEL PAGO DE SALARIOS

Empresa: Logística Montes del Turia, S.L.   CIF: B66234519
Domicilio: Polígono Industrial Fuente del Jarro, calle Ciudad de Sevilla 14, 46988 Paterna (Valencia)
CCC empresa: 46/1098765/32

Trabajador: SANCHIS MOLLÀ, VICENT
NIF: 71234568A    Nº afiliación S.S.: 08/12345678/69
Categoría: Mozo de almacén    Grupo de cotización: 6    Antigüedad: 03/04/2019

Periodo de liquidación: del 01/10/2025 al 31/10/2025 (31 días)

Salario base ........................ 1.280,00
Plus de transporte .................. 95,00
Horas extraordinarias ............... 112,40
Retención IRPF (11,20 %) ............ -165,00

Líquido a percibir: 1.240,12 €, transferencia a ES80 0182 2370 4402 0123 4567.`,
    sensitive: [
      "Logística Montes del Turia",
      "B66234519",
      "Ciudad de Sevilla 14",
      "46988",
      "SANCHIS MOLLÀ",
      "VICENT",
      "71234568A",
      "08/12345678/69",
      "ES80 0182 2370 4402 0123 4567",
    ],
    context: ["Mozo de almacén", "1.280,00", "Retención IRPF", "31/10/2025", "Paterna"],
  },
  {
    name: "alta-hospitalaria",
    text: `SERVIZO GALEGO DE SAÚDE — Complexo Hospitalario Universitario de Santiago
Servicio de Cardiología

INFORME DE ALTA

Paciente: Xoán Carballo Rial    NHC: 0098812
Data de nacemento: 12/08/1951    TSI: CRRL510812913018
Domicilio: Rúa do Hórreo 27, 2º esq., 15702 Santiago de Compostela
Teléfono de contacto (filla, Uxía): 981 55 32 10

Motivo de ingreso: dolor torácico opresivo de 2 horas de evolución.
Diagnóstico principal: infarto agudo de miocardio sin elevación del ST.
Se realiza coronariografía con implante de stent farmacoactivo en la arteria descendente anterior.

Tratamiento al alta: AAS 100 mg, ticagrelor 90 mg cada 12 h, atorvastatina 80 mg.
Revisión en consultas externas con la Dra. Iria Lamas Vilar en 4 semanas.`,
    sensitive: [
      "Xoán Carballo Rial",
      "0098812",
      "12/08/1951",
      "CRRL510812913018",
      "Rúa do Hórreo 27",
      "15702",
      "Uxía",
      "981 55 32 10",
      "Iria Lamas Vilar",
    ],
    context: [
      "infarto agudo de miocardio",
      "ticagrelor 90 mg",
      "Cardiología",
      "4 semanas",
      "Santiago de Compostela",
    ],
  },
  {
    name: "comunidad-propietarios",
    text: `Assumpte: Convocatoria junta extraordinaria — derrama ascensor

Benvolguts veïns,

Os informo que la junta se celebrará el jueves 20 de noviembre a las 19:30 en el vestíbulo de la finca de Carrer de Mallorca 312, 08037 Barcelona.

Orden del día:
1. Aprobación de la derrama para la sustitución del ascensor (presupuesto de Ascensors Pujol i Fills, S.A., 38.500 € + IVA).
2. Reclamación de deuda al propietario del 3º 2ª, Sr. Jordi Puigdomènech Ferrer, que acumula 1.860 € en cuotas impagadas.
3. Ruegos y preguntas.

Quien no pueda asistir puede delegar el voto por escrito. Para cualquier duda, escribid a la administradora, Montserrat Vidal, en mvidal.finques@gmail.com o al 659 87 21 43.

Salutacions,
Montse Vidal
Administradora de fincas colegiada nº 4471`,
    sensitive: [
      "Carrer de Mallorca 312",
      "08037",
      "Ascensors Pujol i Fills",
      "Jordi Puigdomènech Ferrer",
      "Montserrat Vidal",
      "mvidal.finques@gmail.com",
      "659 87 21 43",
      "Montse Vidal",
      "4471",
    ],
    context: ["derrama", "38.500 €", "1.860 €", "20 de noviembre", "Barcelona", "3º 2ª"],
  },
  {
    name: "requerimiento-hacienda",
    text: `AGENCIA TRIBUTARIA
Delegación Especial de Andalucía — Dependencia de Gestión Tributaria

Referencia: 2025GRC41850012345K
Obligado tributario: ROCÍO MÁRQUEZ DELGADO    NIF: 36987412P
Domicilio fiscal: Avda. de la Constitución 48, 5º C, 41001 Sevilla

REQUERIMIENTO

En relación con su declaración del Impuesto sobre la Renta de las Personas Físicas, ejercicio 2024, se le requiere para que aporte, en el plazo de diez días hábiles, la siguiente documentación:

- Justificante de las aportaciones a planes de pensiones deducidas (4.000 euros).
- Contrato de alquiler de la vivienda arrendada en calle Feria 9, 1º, y justificantes de los ingresos percibidos de su inquilino, D. Kwame Mensah (NIE X9876543K).

La documentación puede aportarse en la sede electrónica con su referencia o en cualquier oficina de la AEAT.

El Jefe de la Dependencia,
Fernando Ruiz-Castillo`,
    sensitive: [
      "2025GRC41850012345K",
      "ROCÍO MÁRQUEZ DELGADO",
      "36987412P",
      "Constitución 48",
      "41001",
      "Feria 9",
      "Kwame Mensah",
      "X9876543K",
      "Fernando Ruiz-Castillo",
    ],
    context: [
      "AGENCIA TRIBUTARIA",
      "diez días hábiles",
      "planes de pensiones",
      "4.000 euros",
      "ejercicio 2024",
      "AEAT",
    ],
  },
  {
    name: "transcripcion-llamada",
    text: `Transcripción llamada atención al cliente — 14/11/2025 10:42

AGENTE: Buenos días, le atiende Carla, ¿en qué puedo ayudarle?
CLIENTE: Hola, mira, soy Abdelkader Benali, llamo porque me habéis cobrado dos veces el recibo de la luz.
AGENTE: Lo siento mucho. ¿Me confirma su DNI o NIE?
CLIENTE: Sí, es la i griega cuatro cinco seis siete uno dos tres ge. Y4567123G.
AGENTE: Gracias, señor Benali. Veo el contrato con dirección en calle Cardenal Cisneros 5, bajo, en Alcalá de Henares, ¿correcto?
CLIENTE: Correcto. El cargo está en la cuenta que acaba en 4567... bueno, la ES74 2080 0300 8430 4012 3456.
AGENTE: Perfecto, procedo a abrir una incidencia de devolución. Le llegará un SMS al 634 112 908.`,
    sensitive: [
      "Abdelkader",
      "Benali",
      "Y4567123G",
      "Cardenal Cisneros 5",
      "ES74 2080 0300 8430 4012 3456",
      "634 112 908",
    ],
    context: [
      "cobrado dos veces",
      "recibo de la luz",
      "incidencia de devolución",
      "Alcalá de Henares",
      "Hola, mira",
      "Sí, es la i griega",
    ],
  },
];
