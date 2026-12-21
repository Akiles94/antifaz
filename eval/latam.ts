// LATAM cases: realistic documents from Ecuador, Colombia, Mexico and Argentina. All people, numbers and
// companies are invented (identifiers carry valid check digits so they look real to the detectors).
//
// These are DEVELOPMENT cases: they were written together with the rules of each country, so their
// numbers say the rules work on the formats they were designed for, not how they generalise. The
// README reports the first run against the engine as it was before those rules existed.

import type { Case } from "./cases.ts";

export const LATAM: Case[] = [
  {
    name: "ec-compraventa-vehiculo",
    text: `CONTRATO DE COMPRAVENTA DE VEHÍCULO

En la ciudad de Quito, a 12 de marzo de 2025, comparecen: por una parte, el señor Wilson Patricio Chicaiza Tipán, de nacionalidad ecuatoriana, portador de la cédula de ciudadanía No. 1708452196, domiciliado en la Av. Amazonas N24-123 y Colón, teléfono celular 099 123 4567, en calidad de VENDEDOR; y por otra parte, la compañía Comercializadora Andes Verdes Cía. Ltda., con RUC 1792345618001, representada por la Ing. Mayra Alexandra Villacís Zambrano, con cédula 0908127467, domiciliada en la Av. 6 de Diciembre N33-42 y Bosmediano, en calidad de COMPRADORA.

PRIMERA: El VENDEDOR es dueño de un vehículo marca Chevrolet, modelo Sail, placa PBA-4821, por el valor de 14.500 dólares.
SEGUNDA: El pago se realizará mediante transferencia a la cuenta de ahorros No. 2201234567 del Banco Pichincha, a nombre de Wilson Chicaiza.
TERCERA: Para notificaciones, el vendedor señala el correo wchicaiza@gmail.com y la compradora el teléfono (02) 234-5678.

Fdo.: Wilson Chicaiza Tipán                Fdo.: Mayra Villacís Zambrano`,
    sensitive: [
      "Wilson",
      "Chicaiza",
      "Tipán",
      "1708452196",
      "N24-123",
      "099 123 4567",
      "Andes Verdes",
      "1792345618001",
      "Mayra",
      "Villacís",
      "0908127467",
      "N33-42",
      "PBA-4821",
      "2201234567",
      "wchicaiza@gmail.com",
      "234-5678",
    ],
    context: [
      "Quito",
      "12 de marzo de 2025",
      "VENDEDOR",
      "COMPRADORA",
      "Chevrolet",
      "Sail",
      "14.500 dólares",
      "Banco Pichincha",
    ],
  },
  {
    name: "ec-demanda-unidad-judicial",
    text: `UNIDAD JUDICIAL CIVIL CON SEDE EN EL CANTÓN GUAYAQUIL
Juicio No. 09332-2024-00567

SEÑOR JUEZ:

Yo, Narcisa del Rocío Pincay Lucas, ecuatoriana, mayor de edad, de estado civil divorciada, con cédula de ciudadanía 0104458732, domiciliada en la Cdla. Kennedy Norte, Mz. 105 Solar 4, de esta ciudad, con teléfono +593 98 765 4321, comparezco ante usted con el patrocinio del Abg. Diego Fernando Andrade Cevallos, y propongo demanda de cobro de dinero contra Importadora Litoral S.A., cuyo gerente es el señor Holger Intriago Mero.

Los hechos son los siguientes: el 3 de agosto de 2023 entregué a la demandada la suma de 8.200 dólares como anticipo de mercadería que nunca recibí. Mis notificaciones las recibiré en el correo dandrade.abogados@outlook.com.

Lo certifico.
Abg. Diego Andrade Cevallos`,
    sensitive: [
      "Narcisa",
      "Pincay",
      "Lucas",
      "0104458732",
      "Mz. 105 Solar 4",
      "98 765 4321",
      "Diego",
      "Andrade",
      "Cevallos",
      "09332-2024-00567",
      "Importadora Litoral",
      "Holger",
      "Intriago",
      "dandrade.abogados@outlook.com",
    ],
    context: [
      "UNIDAD JUDICIAL CIVIL",
      "GUAYAQUIL",
      "demanda de cobro de dinero",
      "3 de agosto de 2023",
      "8.200 dólares",
      "anticipo de mercadería",
    ],
  },
  {
    name: "co-accion-de-tutela",
    text: `Bogotá D.C., 4 de junio de 2025

Señor
JUEZ CIVIL MUNICIPAL (REPARTO)
E.S.D.

Referencia: Acción de tutela
Radicado: 11001310300120250012300
Accionante: Juan Camilo Ríos Gómez
Accionado: Salud Vital S.A.S.

Yo, Juan Camilo Ríos Gómez, mayor de edad, identificado con la cédula de ciudadanía número 1.012.345.678 de Bogotá, residente en la Carrera 7 # 71-21 Torre B Oficina 1201, celular 300 123 4567, correo juancamilo.rios@hotmail.com, actuando en nombre propio, interpongo acción de tutela contra Salud Vital S.A.S., NIT 901.234.567-7, representada legalmente por la doctora Luz Marina Cardona Henao, por la vulneración de mis derechos fundamentales a la salud y a la vida digna.

HECHOS
1. Estoy afiliado desde 2019 y la entidad me negó el medicamento ordenado por el especialista.
2. Mi hija Valentina Ríos Ospina, de 9 años, también depende de la cobertura.

Atentamente,
Juan Camilo Ríos Gómez
C.C. 1.012.345.678`,
    sensitive: [
      "Juan Camilo",
      "Ríos Gómez",
      "1.012.345.678",
      "Carrera 7 # 71-21",
      "300 123 4567",
      "juancamilo.rios@hotmail.com",
      "Salud Vital",
      "901.234.567-7",
      "Luz Marina",
      "Cardona Henao",
      "Valentina",
      "Ospina",
      "11001310300120250012300",
    ],
    context: [
      "Bogotá D.C.",
      "4 de junio de 2025",
      "JUEZ CIVIL MUNICIPAL",
      "Acción de tutela",
      "derechos fundamentales a la salud",
      "medicamento",
    ],
  },
  {
    name: "co-arrendamiento-local",
    text: `CONTRATO DE ARRENDAMIENTO DE LOCAL COMERCIAL

Entre los suscritos: INVERSIONES GIRALDO & CÍA. S.C.A., identificada con NIT 830.456.128-2, representada por Fabio Andrés Giraldo Restrepo, mayor de edad, con C.C. 71.234.567 de Medellín, quien en adelante se llamará EL ARRENDADOR; y Yeison Alexánder Bedoya Posada, con cédula de ciudadanía 98.765.432 de Envigado, domiciliado en la Calle 10 Sur # 43A-20 Apartamento 502, teléfono (604) 321 4567, quien en adelante se llamará EL ARRENDATARIO.

PRIMERA. OBJETO. El arrendador entrega a título de arrendamiento el Local 105 del Centro Comercial El Poblado, identificado con matrícula inmobiliaria 001-123456 de la Oficina de Registro de Instrumentos Públicos de Medellín.
SEGUNDA. CANON. El canon mensual es de $3.500.000 (tres millones quinientos mil pesos), pagaderos en la cuenta de ahorros Bancolombia número 12345678901 a nombre del arrendador.
TERCERA. NOTIFICACIONES. Al correo yeison.bedoya@gmail.com o al celular 3109876543.`,
    sensitive: [
      "Giraldo",
      "830.456.128-2",
      "Fabio",
      "Restrepo",
      "71.234.567",
      "Yeison",
      "Bedoya",
      "Posada",
      "98.765.432",
      "Calle 10 Sur # 43A-20",
      "321 4567",
      "001-123456",
      "12345678901",
      "yeison.bedoya@gmail.com",
      "3109876543",
    ],
    context: [
      "Medellín",
      "EL ARRENDADOR",
      "EL ARRENDATARIO",
      "Local 105",
      "Centro Comercial El Poblado",
      "$3.500.000",
      "tres millones quinientos mil pesos",
    ],
  },
  {
    name: "co-chat-whatsapp",
    text: `[12/03/2025, 10:15] Sebastián Montoya: Hola Daniela, ya hablé con el contador
[12/03/2025, 10:16] Daniela Quintero: Perfecto. ¿Le pasaste el NIT de la empresa? Es 900.812.345-5
[12/03/2025, 10:17] Sebastián Montoya: Sí, y mi cédula también, la 79456123. Si necesita llamarme es al +57 301 555 0123
[12/03/2025, 10:19] Daniela Quintero: Listo, yo le escribo al correo dquintero@gmail.com. La factura sale a nombre de Distribuidora Andina Ltda.`,
    sensitive: [
      "Sebastián",
      "Montoya",
      "Daniela",
      "Quintero",
      "900.812.345-5",
      "79456123",
      "301 555 0123",
      "dquintero@gmail.com",
      "Distribuidora Andina",
    ],
    context: ["12/03/2025", "contador", "factura"],
  },
  {
    name: "mx-arrendamiento-cdmx",
    text: `CONTRATO DE ARRENDAMIENTO DE CASA HABITACIÓN

En la Ciudad de México, a 15 de enero de 2025, celebran el presente contrato, por una parte el C. Miguel Ángel Gómez Hernández, con RFC GOHM8503121A8, CURP GOHM850312HJCMRN05 y clave de elector GMHRMG85031214H300, en lo sucesivo EL ARRENDADOR; y por la otra la C. Laura Ramírez Pérez, con RFC RAPL9208152BA, en lo sucesivo LA ARRENDATARIA.

PRIMERA. El inmueble objeto del contrato está ubicado en Av. Insurgentes Sur 1234, Int. 302, Col. Del Valle, Alcaldía Benito Juárez, C.P. 03100, Ciudad de México.
SEGUNDA. La renta mensual es de $18,500.00 (dieciocho mil quinientos pesos 00/100 M.N.), que se pagará mediante transferencia a la CLABE 012180001234567899 de BBVA a nombre del arrendador.
TERCERA. Para notificaciones, el arrendador señala el teléfono (55) 5123-4567 y el correo gomez.miguel85@gmail.com; la arrendataria, el celular 55 9876 5432. Como obligado solidario firma el señor Jorge Luis Soto Cruz.

Miguel Ángel Gómez Hernández          Laura Ramírez Pérez`,
    sensitive: [
      "Miguel",
      "Gómez",
      "Hernández",
      "GOHM8503121A8",
      "GOHM850312HJCMRN05",
      "GMHRMG85031214H300",
      "Laura",
      "Ramírez",
      "Pérez",
      "RAPL9208152BA",
      "Insurgentes Sur 1234",
      "03100",
      "012180001234567899",
      "5123-4567",
      "gomez.miguel85@gmail.com",
      "55 9876 5432",
      "Jorge",
      "Soto",
    ],
    context: [
      "Ciudad de México",
      "15 de enero de 2025",
      "ARRENDADOR",
      "ARRENDATARIA",
      "$18,500.00",
      "dieciocho mil quinientos pesos",
      "BBVA",
    ],
  },
  {
    name: "mx-amparo-jalisco",
    text: `JUICIO DE AMPARO INDIRECTO 1234/2024
JUZGADO DE DISTRITO EN MATERIA ADMINISTRATIVA EN EL ESTADO DE JALISCO
Guadalajara, Jalisco, a 3 de septiembre de 2024.

C. JUEZ DE DISTRITO EN TURNO:

Cuauhtémoc Villaseñor Zepeda, por mi propio derecho, con RFC VIZC800220KPA y CURP VIZC800220HJCLPM02, señalando como domicilio para oír y recibir notificaciones el ubicado en Calle Hidalgo No. 458, entre Juárez y Morelos, Col. Centro, Zapopan, Jalisco, C.P. 45100, y autorizando en términos amplios al Lic. Fernando Javier Orozco Cisneros, con cédula profesional 4567890, ante usted comparezco para promover juicio de amparo contra la resolución del Servicio de Administración Tributaria que determinó un crédito fiscal a mi cargo.

Los hechos derivan de la carpeta de investigación FGJCDMX/CUH-3/UI-2 C/D/01234/05-2024, en la que figura como tercero interesado la sociedad Comercializadora del Pacífico, S.A.P.I. de C.V., y de la que conoce el Tribunal Colegiado en el toca 456/2023-II. Para cualquier aclaración me pueden llamar al (33) 3123-4567.

Protesto lo necesario.
Cuauhtémoc Villaseñor Zepeda`,
    sensitive: [
      "Cuauhtémoc",
      "Villaseñor",
      "Zepeda",
      "VIZC800220KPA",
      "VIZC800220HJCLPM02",
      "Calle Hidalgo No. 458",
      "45100",
      "Fernando",
      "Orozco",
      "Cisneros",
      "4567890",
      "1234/2024",
      "UI-2 C/D/01234/05-2024",
      "Comercializadora del Pacífico",
      "456/2023-II",
      "3123-4567",
    ],
    context: [
      "JUZGADO DE DISTRITO",
      "JALISCO",
      "Guadalajara, Jalisco",
      "3 de septiembre de 2024",
      "juicio de amparo",
      "Servicio de Administración Tributaria",
      "crédito fiscal",
      "Tribunal Colegiado",
    ],
  },
  {
    name: "mx-constancia-laboral-imss",
    text: `CONSTANCIA DE SITUACIÓN LABORAL

Embotelladora del Norte, S.A. de C.V., con RFC ENO070703AB6 y domicilio en Blvd. Díaz Ordaz 1250, Col. Santa María, Monterrey, Nuevo León, C.P. 64650, hace constar que la C. Xóchitl Quezada Olvera, con CURP QUOX890717MNLZLC05, RFC QUOX890717AB8 y número de seguridad social 84729163059, labora en esta empresa desde el 1 de agosto de 2019 como analista, con un salario diario integrado de $850.00 y está inscrita en el Instituto Mexicano del Seguro Social (IMSS).

Su sueldo se deposita en la cuenta CLABE 014180009876543213 de Santander. Para verificar los datos, comunicarse al (81) 8123-4567 con la Lic. María Fernanda Treviño Garza, jefa de Recursos Humanos, o con el Ing. Ricardo Garza Lozano en ricardo.garza@embotelladoranorte.com.mx.

Se expide a solicitud de la interesada para trámites de crédito Infonavit.`,
    sensitive: [
      "Embotelladora del Norte",
      "ENO070703AB6",
      "Díaz Ordaz 1250",
      "64650",
      "Xóchitl",
      "Quezada",
      "Olvera",
      "QUOX890717MNLZLC05",
      "QUOX890717AB8",
      "84729163059",
      "014180009876543213",
      "8123-4567",
      "Fernanda",
      "Treviño",
      "Ricardo",
      "Garza",
      "ricardo.garza@embotelladoranorte.com.mx",
    ],
    context: [
      "CONSTANCIA DE SITUACIÓN LABORAL",
      "Monterrey, Nuevo León",
      "1 de agosto de 2019",
      "analista",
      "$850.00",
      "Instituto Mexicano del Seguro Social",
      "IMSS",
      "Santander",
      "Recursos Humanos",
      "Infonavit",
    ],
  },
  {
    name: "mx-chat-whatsapp",
    text: `[12/03/2025, 10:15] María Guadalupe López: Hola Cuauhtémoc, ya hablé con el contador
[12/03/2025, 10:16] Cuauhtémoc Villaseñor: Perfecto. ¿Le pasaste el RFC de la empresa? Es ABE150625QZ3
[12/03/2025, 10:17] María Guadalupe López: Sí, y mi CURP también, es LOVM780930MPLPZR02. Si necesita llamarme es al +52 55 1234 5678
[12/03/2025, 10:19] Cuauhtémoc Villaseñor: Listo, yo le escribo al correo cvillasenor@outlook.com. La factura sale a nombre de Abarrotes La Esperanza, S.A. de C.V.`,
    sensitive: [
      "Guadalupe",
      "López",
      "Cuauhtémoc",
      "Villaseñor",
      "ABE150625QZ3",
      "LOVM780930MPLPZR02",
      "55 1234 5678",
      "cvillasenor@outlook.com",
      "Abarrotes La Esperanza",
    ],
    context: ["12/03/2025", "contador", "factura"],
  },
  {
    name: "ar-boleto-compraventa",
    text: `BOLETO DE COMPRAVENTA

En la Ciudad Autónoma de Buenos Aires, a los 12 días del mes de marzo de 2025, entre el Sr. Hernán Gabriel Quiroga Benítez, argentino, DNI 28.456.123, CUIT 20-28456123-7, con domicilio en Av. Santa Fe 3421, 5° "B", Ciudad Autónoma de Buenos Aires, teléfono +54 9 11 5123-4567, en adelante EL VENDEDOR; y la Sra. Lucía Belén Ferreyra Domínguez, argentina, DNI 35.789.012, CUIL 27-35789012-3, con domicilio en Bv. Oroño 1250, 2° A, Rosario, Provincia de Santa Fe, en adelante LA COMPRADORA, con la intervención de Inmobiliaria Palermo S.R.L., CUIT 30-70123456-8, se conviene lo siguiente:

PRIMERA: EL VENDEDOR vende a LA COMPRADORA el departamento ubicado en la calle Honduras 4856, piso 3°, unidad funcional 12, por la suma de USD 145.000.
SEGUNDA: La seña de USD 14.500 se abona mediante transferencia al CBU 0140010671234567890125, alias hernan.quiroga.mp, del Banco de la Provincia de Buenos Aires.
TERCERA: Las notificaciones se cursarán a hquiroga@gmail.com y a lferreyra@hotmail.com.

Firman: Hernán Quiroga                Lucía Ferreyra`,
    sensitive: [
      "Hernán",
      "Quiroga",
      "Benítez",
      "28.456.123",
      "20-28456123-7",
      "Santa Fe 3421",
      "5123-4567",
      "Lucía",
      "Ferreyra",
      "Domínguez",
      "35.789.012",
      "27-35789012-3",
      "Oroño 1250",
      "Inmobiliaria Palermo",
      "30-70123456-8",
      "Honduras 4856",
      "0140010671234567890125",
      "hernan.quiroga.mp",
      "hquiroga@gmail.com",
      "lferreyra@hotmail.com",
    ],
    context: [
      "BOLETO DE COMPRAVENTA",
      "Ciudad Autónoma de Buenos Aires",
      "12 días del mes de marzo de 2025",
      "EL VENDEDOR",
      "LA COMPRADORA",
      "USD 145.000",
      "USD 14.500",
      "Banco de la Provincia de Buenos Aires",
    ],
  },
  {
    name: "ar-demanda-juzgado-civil",
    text: `PODER JUDICIAL DE LA NACIÓN
JUZGADO NACIONAL EN LO CIVIL N° 45
Expte. N° 12345/2023 - "OJEDA SANDOVAL, MARCELA EDITH c/ BANCO AUSTRAL DEL PLATA S.A. s/ DAÑOS Y PERJUICIOS"

SE PRESENTA. CONSTITUYE DOMICILIO.

Sr. Juez:
Martín Alejandro Gómez Bustos, abogado, T° 98 F° 456 del C.P.A.C.F., CUIT 20-24567890-9, en mi carácter de apoderado de la Sra. Marcela Edith Ojeda Sandoval, DNI 29.876.543, con domicilio real en calle 7 N° 1234 entre 50 y 51, La Plata, Provincia de Buenos Aires, y constituyendo domicilio procesal en Av. Corrientes 1234, piso 8° "C", Ciudad Autónoma de Buenos Aires, ante V.S. me presento y digo:

I. OBJETO. Promuevo demanda por daños y perjuicios contra Banco Austral del Plata S.A., CUIT 30-65432109-0, con domicilio en Bartolomé Mitre 434, Ciudad Autónoma de Buenos Aires, por las transferencias no autorizadas del 14 de agosto de 2023 desde la cuenta CBU 0070123100045678901235 por $2.450.000 hacia el alias carlos.mendez.pay.

II. PRUEBA. Se acompaña la denuncia penal, Causa N° 45678/2023, que tramita ante la Fiscalía Nacional en lo Criminal y Correccional N° 12, a cargo del Dr. Esteban Villalba. Contacto: gomezbustos@estudiogb.com.ar, (011) 4567-8901.

Proveer de conformidad, SERÁ JUSTICIA.`,
    sensitive: [
      "Ojeda",
      "Sandoval",
      "Marcela",
      "Martín Alejandro",
      "Gómez Bustos",
      "20-24567890-9",
      "29.876.543",
      "calle 7 N° 1234",
      "Corrientes 1234",
      "Banco Austral del Plata",
      "30-65432109-0",
      "Bartolomé Mitre 434",
      "0070123100045678901235",
      "carlos.mendez.pay",
      "12345/2023",
      "45678/2023",
      "Esteban",
      "Villalba",
      "gomezbustos@estudiogb.com.ar",
      "4567-8901",
    ],
    context: [
      "PODER JUDICIAL DE LA NACIÓN",
      "JUZGADO NACIONAL EN LO CIVIL N° 45",
      "DAÑOS Y PERJUICIOS",
      "La Plata, Provincia de Buenos Aires",
      "Ciudad Autónoma de Buenos Aires",
      "14 de agosto de 2023",
      "$2.450.000",
      "Fiscalía Nacional en lo Criminal y Correccional N° 12",
    ],
  },
  {
    name: "ar-constancia-laboral",
    text: `CONSTANCIA DE TRABAJO

Logística Pampeana S.A., CUIT 30-61234567-4, con domicilio en Av. Colón 1234, B° Centro, Córdoba, C.P. X5000, certifica que el Sr. Gastón Emiliano Sosa Villalba, DNI 31.765.432, CUIL 20-31765432-5, legajo 1042, se desempeña como Analista Administrativo desde el 1 de marzo de 2018, con una remuneración bruta de $1.250.000.

Los haberes se acreditan en la cuenta CBU 0110315930001234567892 del Banco de la Nación Argentina. Para consultas, comunicarse al (0351) 456-7890 con la Lic. Romina Soledad Aguirre, Gerente de Recursos Humanos, o escribir a rrhh@logisticapampeana.com.ar.

La presente se extiende a pedido del interesado para ser presentada ante la ANSES.`,
    sensitive: [
      "Logística Pampeana",
      "30-61234567-4",
      "Colón 1234",
      "X5000",
      "Gastón",
      "Sosa",
      "Villalba",
      "31.765.432",
      "20-31765432-5",
      "0110315930001234567892",
      "456-7890",
      "Romina",
      "Aguirre",
      "rrhh@logisticapampeana.com.ar",
    ],
    context: [
      "CONSTANCIA DE TRABAJO",
      "Córdoba",
      "Analista Administrativo",
      "1 de marzo de 2018",
      "$1.250.000",
      "Banco de la Nación Argentina",
      "Gerente de Recursos Humanos",
      "ANSES",
    ],
  },
  {
    name: "ar-locacion-mendoza",
    text: `CONTRATO DE LOCACIÓN

En la ciudad de Mendoza, a 3 de abril de 2025, entre el Sr. Rubén Darío Cabrera Oviedo, DNI 22.345.678, CUIT 20-22345678-3, con domicilio en Av. San Martín 1520, 1° Piso, Oficina 4, teléfono (0261) 423-4567, en adelante EL LOCADOR, y la Sra. Silvana Noemí Peralta Coronel, DNI 27.123.456, CUIL 27-27123456-8, celular 0261 15-512-3456, con domicilio en Barrio Los Olivos, Manzana F, Casa 12, Godoy Cruz, en adelante LA LOCATARIA, se celebra el presente contrato sobre el inmueble ubicado en calle Belgrano 345, Dpto. 6, Godoy Cruz, por un alquiler mensual de $450.000.

El pago se hará por transferencia al CBU 0720042700001234567891. Como garante se presenta el Sr. Néstor Fabián Villegas, DNI 20.987.654, domiciliado en Pasaje Los Álamos 77, Luján de Cuyo, mail nvillegas@yahoo.com.ar.`,
    sensitive: [
      "Rubén",
      "Cabrera",
      "Oviedo",
      "22.345.678",
      "20-22345678-3",
      "San Martín 1520",
      "423-4567",
      "Silvana",
      "Peralta",
      "Coronel",
      "27.123.456",
      "27-27123456-8",
      "15-512-3456",
      "Los Olivos",
      "Belgrano 345",
      "0720042700001234567891",
      "Néstor",
      "Villegas",
      "20.987.654",
      "Los Álamos 77",
      "nvillegas@yahoo.com.ar",
    ],
    context: [
      "CONTRATO DE LOCACIÓN",
      "Mendoza",
      "3 de abril de 2025",
      "EL LOCADOR",
      "LA LOCATARIA",
      "Godoy Cruz",
      "$450.000",
    ],
  },
  {
    name: "ar-chat-whatsapp",
    text: `[12/03/2025 10:15] Agustina Paz: Hola Facu! Ya hablé con el contador
[12/03/2025 10:16] Facundo Lencina: Genial, ¿le pasaste el CUIT de la empresa? Es 30-69876543-3
[12/03/2025 10:17] Agustina Paz: Sí, y mi CUIL también, es 27-33987654-7. Mi cel es 11 5555-1234 por si necesita llamarme
[12/03/2025 10:19] Facundo Lencina: Dale, le escribo a agus.paz@gmail.com. La factura sale a nombre de Ferretería El Tornillo S.R.L. y pagan al alias facu.lencina.mp
[12/03/2025 10:21] Agustina Paz: Perfecto, mañana paso con la camioneta, la patente es AB 123 CD`,
    sensitive: [
      "Agustina",
      "Facundo",
      "Lencina",
      "30-69876543-3",
      "27-33987654-7",
      "5555-1234",
      "agus.paz@gmail.com",
      "Ferretería El Tornillo",
      "facu.lencina.mp",
      "AB 123 CD",
    ],
    context: ["12/03/2025", "contador", "factura", "camioneta"],
  },
];

/** Ordinary Ecuadorian, Colombian, Mexican and Argentine texts with no personal data: all of it is context. */
export const LATAM_CLEAN: Array<{ name: string; text: string }> = [
  {
    name: "noticia-ecuador",
    text: `El Servicio de Rentas Internas informó que la recaudación tributaria creció 8 % en el primer trimestre, impulsada por Pichincha, Guayas y Azuay. El Banco Central del Ecuador prevé que la economía mantenga su ritmo durante el año, mientras la Asamblea Nacional debate una reforma al Código Orgánico Tributario. En Quito, Guayaquil y Cuenca las cámaras de comercio piden agilizar los trámites en el Instituto Ecuatoriano de Seguridad Social (IESS) y en el Registro Mercantil.

La Universidad San Francisco de Quito y la Escuela Politécnica Nacional presentaron un estudio sobre el turismo en las Islas Galápagos, Manabí y Esmeraldas.`,
  },
  {
    name: "noticia-colombia",
    text: `La DIAN reportó un recaudo récord en Bogotá, Medellín, Cali y Barranquilla durante el primer semestre. El Ministerio de Hacienda y Crédito Público anunció que el Banco de la República mantendrá su tasa de interés, mientras la Corte Constitucional estudia una demanda contra la reforma pensional. La Superintendencia de Industria y Comercio y la Contraloría General de la República pidieron más transparencia a las empresas de servicios públicos.

En Antioquia, Santander y el Valle del Cauca, las cámaras de comercio impulsan la Ruta del Café y el turismo hacia Cartagena, Santa Marta y el Eje Cafetero. La Universidad Nacional de Colombia y la Universidad de los Andes publicaron un informe sobre la movilidad en la Avenida Caracas y la Carrera Séptima.`,
  },
  {
    name: "noticia-mexico",
    text: `El Servicio de Administración Tributaria informó que la recaudación creció 6 % en el primer trimestre, impulsada por la Ciudad de México, Jalisco y Nuevo León. El Banco de México mantuvo su tasa de interés, mientras la Suprema Corte de Justicia de la Nación analiza una reforma al Código Fiscal de la Federación. En Guadalajara, Monterrey y Puebla, las cámaras de comercio piden agilizar los trámites ante el Instituto Mexicano del Seguro Social (IMSS) y el Infonavit.

La Universidad Nacional Autónoma de México y el Instituto Politécnico Nacional presentaron un estudio sobre el transporte en Paseo de la Reforma, la Avenida Insurgentes y el Periférico. Las fiestas patrias del 16 de septiembre atraen turistas a Oaxaca, Yucatán y Quintana Roo, y los murales del Centro Histórico se remontan a siglos antes de nuestra era, hacia el año 500 a. C.`,
  },
  {
    name: "noticia-argentina",
    text: `El INDEC informó que la inflación mensual fue de 2,4 % y que el consumo creció en la Ciudad de Buenos Aires, Córdoba y Santa Fe. El Banco Central de la República Argentina mantuvo su tasa de interés, mientras la Corte Suprema de Justicia de la Nación analiza una reforma del Código Civil y Comercial. En Rosario, Mendoza y Tucumán, las cámaras de comercio piden agilizar los trámites en la ANSES y en la ARCA.

La Universidad de Buenos Aires y la Universidad Nacional de Córdoba presentaron un estudio sobre el transporte en la Avenida 9 de Julio, la Avenida Corrientes y el Riachuelo. Las vacaciones de invierno atraen turistas a Bariloche, Ushuaia y la Quebrada de Humahuaca, y las Cataratas del Iguazú reciben visitantes durante todo el año.`,
  },
];
