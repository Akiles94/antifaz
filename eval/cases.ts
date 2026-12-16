// Evaluation cases: realistic Spanish documents. All people, numbers and companies are invented
// (the identifiers carry valid check digits so they look real to the detectors).
//
// `sensitive`: strings that must NOT appear in the masked text.
// `context`: strings that MUST still appear (what makes the text useful to an AI).
//
// DEV cases were used while tuning the rules. HOLDOUT cases were written before any tuning; their
// first run (94.4 % coverage, 86.7 % context) found bugs that were then fixed, so they are no longer
// blind. BLIND cases were written last and their numbers are reported as first measured.

export interface Case {
  name: string;
  text: string;
  sensitive: string[];
  context: string[];
}

export const DEV: Case[] = [
  {
    name: "contrato-arrendamiento",
    text: `CONTRATO DE ARRENDAMIENTO DE VIVIENDA

En Madrid, a 1 de febrero de 2025.

REUNIDOS

De una parte, D. Alberto Gómez Navarro, mayor de edad, con DNI 50123456Q, en calidad de ARRENDADOR.

De otra parte, Dña. Ioana Popescu, con NIE Y2345678Z, en calidad de ARRENDATARIA.

EXPONEN

I. Que el arrendador es propietario de la vivienda sita en Calle de Toledo 45, 3º izq., 28005 Madrid, con referencia catastral 9872023VH5797S0001WX.

II. La renta mensual será de 1.150 euros, que la arrendataria abonará en la cuenta ES91 2100 0418 4502 0005 1332 del arrendador. La fianza equivale a una mensualidad, conforme a la Ley de Arrendamientos Urbanos.

Para cualquier comunicación: alberto.gomez.navarro@gmail.com / 654 321 987.

Fdo.: Alberto Gómez Navarro                     Fdo.: Ioana Popescu`,
    sensitive: [
      "Alberto",
      "Gómez Navarro",
      "50123456Q",
      "Popescu",
      "Y2345678Z",
      "Toledo 45",
      "9872023VH5797S0001WX",
      "ES91 2100 0418 4502 0005 1332",
      "alberto.gomez",
      "654 321 987",
    ],
    context: [
      "1.150 euros",
      "Ley de Arrendamientos Urbanos",
      "fianza",
      "ARRENDADOR",
      "ARRENDATARIA",
      "1 de febrero de 2025",
    ],
  },
  {
    name: "informe-medico",
    text: `HOSPITAL UNIVERSITARIO LA PAZ — Servicio de Cardiología
Informe de alta

Paciente: Carmen Ruiz Delgado
NHC: 2024-778812
CIP: RUDE681103118012
Fecha de nacimiento: 03/11/1968
Domicilio: Avda. de la Albufera 210, 5º B, 28038 Madrid
Teléfono de contacto: 91 456 78 90

Motivo de ingreso: dolor torácico opresivo de 2 horas de evolución. La paciente, diabética tipo 2 e hipertensa, acude acompañada de su hija Lucía.
Juicio clínico: síndrome coronario agudo sin elevación del ST.
Tratamiento: ácido acetilsalicílico 100 mg, atorvastatina 80 mg.

Dr. Fernando Villalba Ortiz
Nº colegiado 282845123`,
    sensitive: [
      "Carmen",
      "Ruiz Delgado",
      "2024-778812",
      "RUDE681103118012",
      "03/11/1968",
      "Albufera 210",
      "91 456 78 90",
      "Lucía",
      "Villalba",
      "282845123",
    ],
    context: [
      "dolor torácico",
      "diabética tipo 2",
      "síndrome coronario agudo",
      "atorvastatina 80 mg",
      "Servicio de Cardiología",
      "hija",
    ],
  },
  {
    name: "carta-despido",
    text: `CARTA DE DESPIDO DISCIPLINARIO

Sevilla, 4 de septiembre de 2024

D. Javier Martínez Ruiz
DNI 12345678Z
C/ Feria 23, 1º A, 41003 Sevilla

Muy señor nuestro:

La empresa Logística Ibérica del Sur, S.L., con CIF B12345674, le comunica su despido disciplinario con efectos del día de hoy, al amparo del artículo 54.2.a) del Estatuto de los Trabajadores. Como consta en el informe del responsable de almacén, Sr. Antonio Gil, usted se ausentó de su puesto los días 12, 13 y 14 de agosto sin justificación.

Su número de afiliación a la Seguridad Social es 41/10234567/23. La liquidación se abonará en su cuenta habitual.

Fdo.: Laura Sánchez Prieto
Directora de Recursos Humanos`,
    sensitive: [
      "Javier",
      "Martínez Ruiz",
      "12345678Z",
      "Feria 23",
      "Logística Ibérica",
      "B12345674",
      "Antonio Gil",
      "41/10234567/23",
      "Laura Sánchez",
      "Prieto",
    ],
    context: [
      "despido disciplinario",
      "artículo 54.2.a) del Estatuto de los Trabajadores",
      "sin justificación",
      "Recursos Humanos",
      "Sevilla, 4 de septiembre de 2024",
    ],
  },
  {
    name: "chat-whatsapp",
    text: `[12/03/25, 10:32:15] Marta Ferrer: Oye, ¿has hablado con el abogado de Iñaki?
[12/03/25, 10:33:02] Pablo: Sí, el Sr. Etxeberria dice que firmamos el jueves
[12/03/25, 10:33:40] Marta Ferrer: Vale. Pásale mi móvil: 611 22 33 44
[12/03/25, 10:35:11] Pablo: Hecho. Su correo es i.etxeberria@bufete-etxeberria.es por si acaso
[12/03/25, 10:36:00] Marta Ferrer: Genial, y dile a Jordi Puig i Ferrer que me mande la factura`,
    sensitive: [
      "Marta Ferrer",
      "Pablo",
      "Iñaki",
      "Etxeberria",
      "611 22 33 44",
      "i.etxeberria",
      "Jordi Puig",
    ],
    context: ["firmamos el jueves", "la factura", "abogado"],
  },
  {
    name: "escritura-mayusculas",
    text: `NÚMERO DOS MIL CIENTO TREINTA Y CUATRO.
EN VALENCIA, A DIEZ DE MARZO DE DOS MIL VEINTICINCO.
ANTE MÍ, MIGUEL ÁNGEL SORIANO PASTOR, NOTARIO DEL ILUSTRE COLEGIO DE VALENCIA,
COMPARECEN:
DOÑA MARÍA JOSÉ CANO VIDAL, MAYOR DE EDAD, CON DNI 33456789T, Y DON RAFAEL CANO VIDAL, CON DNI 33456780Z, QUIENES INTERVIENEN EN NOMBRE DE LA MERCANTIL CONSTRUCCIONES CANO HERMANOS, S.L., CON CIF B98765431.
EXPONEN: QUE LA CITADA MERCANTIL ES DUEÑA DEL LOCAL SITO EN CALLE COLÓN 18, BAJO, 46004 VALENCIA.`,
    sensitive: [
      "SORIANO PASTOR",
      "MARÍA JOSÉ",
      "CANO VIDAL",
      "33456789T",
      "RAFAEL",
      "33456780Z",
      "CONSTRUCCIONES CANO",
      "B98765431",
      "COLÓN 18",
    ],
    context: [
      "NOTARIO",
      "MAYOR DE EDAD",
      "EXPONEN",
      "MERCANTIL",
      "DIEZ DE MARZO DE DOS MIL VEINTICINCO",
    ],
  },
];

export const HOLDOUT: Case[] = [
  {
    name: "demanda-juicio-verbal",
    text: `AL JUZGADO DE PRIMERA INSTANCIA Nº 3 DE BILBAO

Dña. Ainhoa Uriarte Larrea, Procuradora de los Tribunales, en nombre y representación de D. Koldo Aguirre Zabala, mayor de edad, con DNI 16054321T y domicilio en Gran Vía 45, 6º dcha., 48011 Bilbao, bajo la dirección letrada de D. Mikel Arana Gorostiza, ante el Juzgado comparezco y DIGO:

Que formulo DEMANDA DE JUICIO VERBAL en reclamación de 4.850 euros contra la mercantil Reformas Bizkaia Integral, S.L., con CIF B95123457, con domicilio social en Polígono Ugaldeguren III, parcela 7, 48170 Zamudio.

HECHOS
PRIMERO.- Mi representado contrató con la demandada la reforma integral de su cocina por importe de 9.700 euros, que abonó íntegramente mediante transferencia desde su cuenta ES76 2095 0611 0091 1234 5678.
SEGUNDO.- La obra quedó sin terminar. El encargado, Sr. Txema Lasa, reconoció por correo electrónico (tlasa@reformasbizkaia.com) que no la terminarían.`,
    sensitive: [
      "Ainhoa",
      "Uriarte Larrea",
      "Koldo",
      "Aguirre Zabala",
      "16054321T",
      "Gran Vía 45",
      "Mikel",
      "Arana Gorostiza",
      "Reformas Bizkaia",
      "B95123457",
      "ES76 2095 0611 0091 1234 5678",
      "Txema",
      "Lasa",
      "tlasa@",
    ],
    context: [
      "JUZGADO DE PRIMERA INSTANCIA",
      "4.850 euros",
      "DEMANDA DE JUICIO VERBAL",
      "reforma integral de su cocina",
      "9.700 euros",
      "sin terminar",
    ],
  },
  {
    name: "correo-rrhh",
    text: `De: Nuria Castells <nuria.castells@textilsbcn.com>
Para: Pol Serra
Asunto: Tu baja por paternidad

Hola Pol,

Te confirmo que hemos tramitado tu prestación por nacimiento y cuidado de menor ante el INSS. Necesito que me confirmes tu número de la Seguridad Social (tengo apuntado 08/12345678/81) y la cuenta donde quieres cobrar la nómina de este mes, porque la que tenemos (2100 0418 45 0200051332) da error.

Si tienes dudas llámame al 93 412 56 78 o pregúntale a Montse Vidal, que lleva las nóminas.

Un saludo,
Nuria Castells
Departamento de Personas — Tèxtils Barcelona, S.A.`,
    sensitive: [
      "Nuria",
      "Castells",
      "nuria.castells",
      "Pol",
      "Serra",
      "08/12345678/81",
      "2100 0418 45 0200051332",
      "93 412 56 78",
      "Montse Vidal",
      "Tèxtils Barcelona",
    ],
    context: [
      "baja por paternidad",
      "prestación por nacimiento y cuidado de menor",
      "INSS",
      "nómina",
      "da error",
    ],
  },
  {
    name: "parte-accidente",
    text: `Declaración amistosa de accidente

Conductor A: Óscar Herrero Campos, DNI 71234567B, teléfono 678 90 12 34. Vehículo matrícula 4821 KLM, asegurado en Mutua Castellana con póliza nº 0045-778899.
Conductor B: Rocío Fuentes Arias, NIE X9876543B (sic), domiciliada en Paseo de Zorrilla 77, 47007 Valladolid. Matrícula del vehículo: 1209 HJR.

Circunstancias: el vehículo B se incorporó a la rotonda sin ceder el paso y golpeó la puerta trasera derecha del vehículo A. No hubo heridos.

Testigo: Gregorio Benito, vecino de la zona.`,
    sensitive: [
      "Óscar",
      "Herrero Campos",
      "71234567B",
      "678 90 12 34",
      "4821 KLM",
      "0045-778899",
      "Rocío",
      "Fuentes Arias",
      "X9876543B",
      "Zorrilla 77",
      "1209 HJR",
      "Gregorio Benito",
    ],
    context: ["sin ceder el paso", "puerta trasera derecha", "No hubo heridos", "rotonda"],
  },
];
