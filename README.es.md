# antifaz

[![npm](https://img.shields.io/npm/v/antifaz)](https://www.npmjs.com/package/antifaz)
[![CI](https://github.com/Akiles94/antifaz/actions/workflows/ci.yml/badge.svg)](https://github.com/Akiles94/antifaz/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

**Ponle un antifaz a tus documentos antes de dárselos a una IA.**

antifaz sustituye los datos personales de documentos en español por marcadores con tipo
(`[PERSONA_1]`, `[DNI_1]`, `[IBAN_1]`…) que conservan el sentido. Mantiene cada marcador igual en
todos tus documentos, te da la tabla de equivalencias y devuelve los datos reales a la respuesta de
la IA. Todo se ejecuta en tu equipo: sin modelos, sin llamadas de red, sin telemetría y sin
dependencias.

[Read in English](README.md)

```text
Dña. María José Cano Vidal (DNI 33456789T), vecina de C/ Colón 18, 3º B, 46004 Valencia, reclama
a Reformas Bizkaia Integral, S.L. 4.850 € por una obra sin terminar. El encargado, Sr. Etxeberria,
admitió el retraso por correo (txomin@reformasbizkaia.es). Cano Vidal pagó por transferencia desde
ES91 2100 0418 4502 0005 1332.
```

se convierte en

```text
Dña. [PERSONA_1] (DNI [DNI_1]), vecina de [DIRECCION_1] Valencia, reclama a [ORGANIZACION_1]
4.850 € por una obra sin terminar. El encargado, Sr. [PERSONA_2], admitió el retraso por correo
([EMAIL_1]). [PERSONA_1] pagó por transferencia desde [IBAN_1].
```

La IA sigue sabiendo quién reclama qué a quién, cuánto y por qué: el importe, la ciudad y la
historia se quedan. «Cano Vidal» más adelante es el mismo `[PERSONA_1]`, y lo será también en el
siguiente documento. Cuando la IA responda *«enviad un burofax a [ORGANIZACION_1] en nombre de
[PERSONA_1]…»*, `antifaz restaurar` te devuelve la respuesta con los nombres reales.

## Empezar

Necesita Node 24. Funciona en Windows, macOS y Linux.

```bash
npx antifaz anonimizar ./expediente -t tabla.xlsx   # enmascara todo en ./masked y crea la tabla
npx antifaz restaurar respuesta.txt                 # devuelve los datos reales a la respuesta de la IA
npx antifaz web                                     # lo mismo en una página local, sin terminal
```

La primera vez se crea `antifaz.vault`, cifrado con una frase de paso que eliges tú. Usa la misma
bóveda para todos los documentos de un asunto y los marcadores serán los mismos en todos.

| | Comando |
|---|---|
| Enmascarar archivos, o carpetas enteras con su estructura | `antifaz anonimizar <archivos o carpetas…>` |
| Enmascarar lo que pegas | `antifaz texto < nota.txt` |
| Restaurar la respuesta de la IA, o una carpeta entera | `antifaz restaurar respuesta.md` · `antifaz restaurar ./caso-ia -o ./caso-final` · `antifaz restaurar -` |
| Ver o exportar la tabla | `antifaz tabla` · `antifaz tabla -o tabla.xlsx` (.csv .html .md .json) |
| Marcar un falso positivo | `antifaz excluir PERSONA_7` |
| Enmascarar siempre un cliente o proyecto | `antifaz agregar "Proyecto Atlas" --type PROYECTO` |

## Cómo se restaura

antifaz no necesita saber de qué documento viene un texto, ni siquiera que estuviera enmascarado.
Lee los **marcadores**:

1. **Al enmascarar**, cada dato sensible recibe un marcador (`[PERSONA_1]`) y el par *marcador →
   valor real* se guarda en la bóveda (`antifaz.vault`, cifrada). La bóveda es la única memoria.
2. **Al restaurar** (`restaurar`), antifaz recorre un texto (la respuesta de la IA, un archivo
   enmascarado, un archivo que la IA haya creado) buscando cadenas con forma de marcador: un tipo
   conocido y un número, como `[PERSONA_1]`, `PERSONA_1` o `[PERSONA 1]`. Busca cada una en la
   bóveda y escribe el valor real en su lugar. Todo lo demás se deja exactamente como está.
3. **Los nombres de archivos y carpetas** se restauran igual (`Contrato PERSONA_1.docx`).

De ahí se deduce:

- **Restaura con la misma bóveda (y la misma frase de paso) con la que enmascaraste.** Los números
  solo significan algo dentro de una bóveda: con otra, `[PERSONA_1]` sería otra persona. Usa una
  bóveda por asunto. Con una carpeta, antifaz lo comprueba: cada bóveda tiene un identificador
  aleatorio, `ANTIFAZ.md` lo lleva anotado y `restaurar` se detiene si la carpeta se enmascaró con
  otra bóveda (`--force` restaura igualmente). Un archivo suelto o un texto pegado no llevan
  identificador, así que ahí nada puede avisarte: ten a mano la bóveda correcta.
- **Un marcador con buena pinta que no está en la bóveda** (`[PERSONA_9]`, inventado por la IA) se
  deja como está y se lista. antifaz nunca adivina.
- **Dónde queda el resultado.** `antifaz anonimizar` escribe en `./masked` y `antifaz restaurar` en
  `./restored` (`-o` lo cambia). `antifaz restaurar respuesta.md` escribe
  `./restored/respuesta.restored.md`; `antifaz restaurar -` lee de la entrada estándar y escribe
  por la salida estándar. El archivo que restauras no se modifica nunca.

## Trabajar con una IA sobre una carpeta

Enmascarar no sirve solo para *enviar* documentos: sirve para *trabajar* con ellos. Enmascaras una
carpeta, dejas que la IA la lea y cree lo que necesites (un informe, una hoja de cálculo, un
script, una presentación) y lo restauras todo en tu equipo con los datos reales. Nada real llega
nunca a la IA.

```bash
antifaz anonimizar ./caso -o ./caso-ia      # copia enmascarada: misma estructura, nombres enmascarados, ANTIFAZ.md
# … trabajas con Claude, ChatGPT o Copilot sobre ./caso-ia: lee, crea y edita archivos ahí …
antifaz restaurar ./caso-ia -o ./caso-final # todo, con los datos reales de vuelta
```

- **Misma estructura, nombres enmascarados.** `Contrato Ioana Popescu.docx` pasa a ser
  `Contrato PERSONA_1.docx` y vuelve con su nombre real. Los archivos que antifaz no puede
  enmascarar (imágenes, comprimidos, ejecutables) no se copian a la carpeta enmascarada y se
  listan para que lo sepas.
- **Instrucciones para la IA.** `ANTIFAZ.md` le explica cómo usar los marcadores y cuántos hay de
  cada tipo, nunca sus valores reales. Dile a tu herramienta que lo lea, o escríbelo donde ella lo
  lee sola: `--guide CLAUDE.md` o `--guide AGENTS.md`. Con `--no-guide` no se escribe. Nunca se
  copia a la carpeta restaurada.
- **Se restaura todo lo que haga la IA:** Markdown, texto, Word, Excel, PowerPoint, CSV, HTML,
  SVG, JSON, notebooks, SQL y código de los lenguajes habituales. Los valores reales se escapan
  según dónde caigan: un nombre con apóstrofo dentro de una cadena de Python o SQL, un `&` en
  HTML, unas comillas en JSON. Lo demás, como las imágenes, se copia tal cual.
- **Los marcadores mal escritos se recuperan:** `PERSONA_1`, `persona_1`, `\[PERSONA_1\]`
  (Markdown), `[PERSONA 1]`. En código solo se restauran `[PERSONA_1]` y `PERSONA_1` en
  mayúsculas, así que una variable llamada `persona_1` sigue siendo una variable.
- **Te avisa de lo que necesita a una persona:** marcadores que la IA se ha inventado
  (`[PERSONA_9]` no está en la bóveda) y huecos que te ha dejado (`[FALTA: el importe]`).

## El problema

- **Datos que no puedes pegar.** Contratos, informes médicos, nóminas, demandas, correos de RR. HH.:
  los documentos en los que más ayuda una IA están llenos de DNI, nombres, IBAN y direcciones que no
  deben salir de tu equipo (RGPD, secreto profesional, la confianza de tu cliente).
- **Tachar lo destroza.** Si todo se convierte en `XXXX`, la IA ya no distingue al demandante del
  demandado ni al paciente del médico, y la respuesta empeora.
- **Sin coherencia entre documentos.** Un asunto son diez documentos, no uno. Si «Ana Gil» es
  `PERSONA_1` en la demanda y `PERSONA_4` en los correos, la IA no puede relacionarlos.
- **Las herramientas genéricas no conocen los datos españoles.** No distinguen un NIE de un CIF, ni
  entienden el «D.ª» delante de un nombre, el «SANCHIS MOLLÀ, VICENT» de una nómina o que «Uxía»
  es una persona.

## Qué incluye

| | Qué hace |
|---|---|
| Marcadores con tipo | `[PERSONA_1]`, `[ORGANIZACION_2]`, `[DNI_1]`… La IA conserva los papeles y la historia; solo pierde las identidades. |
| Coherente entre documentos | Una bóveda por asunto. «María López Torres», «MARÍA LÓPEZ», «la Sra. López Torres» y «López» (en un documento donde aparece) son `[PERSONA_1]`; un teléfono escrito «612 34 56 78» y «612-345-678» es un único `[TELEFONO_1]`. |
| Restaurar la respuesta | `restaurar` devuelve los valores reales, también si la IA quita los corchetes (`PERSONA_1`), en texto y en carpetas enteras de archivos creados por la IA. |
| Tabla de equivalencias | Marcador, valor real, todas las variantes encontradas, cuántas veces y en qué documentos, y qué regla lo detectó. En Excel, CSV, HTML con buscador, Markdown o JSON. |
| Office sin romperlo | .docx y .pptx conservan el formato (un nombre partido entre negrita y cursiva se detecta igual), encabezados, pies, notas, comentarios y enlaces; se borra el autor de los metadatos. En .xlsx la cabecera de la columna da el tipo: bajo «Apellidos», «Torres» es una persona. |
| Datos españoles comprobados | DNI, NIE, CIF, NSS, IBAN y CCC con su dígito de control; teléfonos en cualquier agrupación; direcciones con piso y puerta; números de procedimiento y de historia clínica tras su etiqueta. |
| Ecuador y Colombia | Cédula y RUC de Ecuador y NIT de Colombia con su dígito de control; cédulas, cuentas bancarias, placas y números de proceso por su etiqueta; móviles y fijos de ambos países; direcciones de Quito (`N24-123 y Colón`), de Guayaquil (`Mz. 105 Solar 4`) y de las ciudades colombianas (`Calle 72 # 10-34`); empresas S.A.S., Ltda. y Cía. Ltda.; nombres y lugares de ambos países. Cada país es un archivo en `src/countries/`. |
| México | CURP, RFC y CLABE con su dígito de control; número del IMSS, clave de elector del INE, cédula profesional y placas por su etiqueta; teléfonos (`55 1234 5678`, `(33) 3123-4567`); direcciones con colonia, alcaldía y código postal (`Av. Insurgentes Sur 1234, Int. 302, Col. Del Valle, C.P. 03100`); números de amparo, toca y carpetas de investigación; empresas S.A. de C.V., S. de R.L. de C.V., S.A.P.I., S.A.B. y A.C.; nombres y lugares de México. |
| Argentina | CUIT, CUIL y CDI con su dígito de control, y CBU con el de sus dos bloques; CVU, alias (`alias: juan.perez.mp`), un DNI dicho en una frase, placas y números de expediente (`Expte. N° 12345/2023`, `CUIJ`) por su etiqueta; teléfonos con su característica (`011 4567-8901`, `(0351) 456-7890`, `15 5123-4567`); direcciones con piso y puerta, bocacalles y barrio (`Av. Santa Fe 3421, 5° "B"`, `calle 7 N° 1234 entre 50 y 51` y `domicilio en Bartolomé Mitre 434`, que no lleva «calle»); sociedades S.R.L. y S.A.I.C.; nombres y lugares de Argentina. |
| Bóveda cifrada | scrypt + AES-256-GCM, escrita de forma atómica y legible solo por ti. |
| Página web local | `antifaz web` para quien no usa la terminal: pegar, enmascarar, copiar, restaurar, archivos y tabla. Solo escucha en 127.0.0.1 y con un token aleatorio. |

### Qué detecta

| Marcador | Ejemplos |
|---|---|
| `PERSONA` | D. Javier Martínez Ruiz · JOSÉ LUIS ZAMBRANO · Arrendataria: Ioana Popescu · Hola Marta, · soy Abdelkader Benali · SANCHIS MOLLÀ, VICENT · participantes de un chat |
| `ORGANIZACION` | Construcciones Cano Hermanos, S.L. · Grupo Atlas · Pérez & García Abogados (los organismos públicos, como juzgados, la AEAT o la Seguridad Social, se mantienen: son contexto, no datos personales) |
| `DIRECCION` | C/ Alcalá 123, 4º B, 28009 · Rúa do Hórreo 27, 2º esq. · Polígono Industrial … nave 4 · 15702 Santiago · Av. Amazonas N24-123 y Colón · Carrera 7 # 71-21 Torre B |
| `DNI` `NIE` `CIF` `PASAPORTE` `NSS` `TARJETA_SANITARIA` | 12345678Z · X1234567L · B12345674 · 28/12345678/40 · códigos CIP/TSI |
| `CEDULA` `RUC` `NIT` | 1708452196 (Ecuador, con dígito de control) · C.C. 1.012.345.678 (Colombia, tras su etiqueta) · RUC 1792345618001 · NIT 901.234.567-7 · clave de elector del INE · cédula profesional 4567890 |
| `CURP` `RFC` | GOHM850312HJCMRN05 · GOHM8503121A8 (persona) · CME1503128A2 (empresa), ambos con su dígito de control |
| `CUIT` | 20-12345678-6 · 30-70308853-4 · CUIL 27-12345678-0 (CUIT, CUIL y CDI son un mismo número, con su dígito de control) |
| `IBAN` `CUENTA` `TARJETA` | ES91 2100 0418 4502 0005 1332 (también con una errata) · CCC de 20 dígitos · CBU argentino (dos dígitos de control) y alias · tarjetas (Luhn) |
| `TELEFONO` `EMAIL` `URL` `IP` | +34 612 34 56 78 · 91 456 78 90 · ana@gil.es |
| `EXPEDIENTE` | Procedimiento Ordinario 123/2024 · NIG · NHC · historia clínica · póliza · nº colegiado · 17230-2023-01234 · radicado 11001310300120250012300 |
| `MATRICULA` `REF_CATASTRAL` `FECHA_NACIMIENTO` | 1234 BCD · referencia catastral de 20 caracteres · fecha de nacimiento / data de naixement |

Los nombres se detectan sin modelo de lenguaje, mediante:
- tratamientos, etiquetas de formulario, saludos y firmas;
- participantes de chats y presentaciones («soy…»);
- secuencias de palabras en mayúscula que empiezan por uno de los 3.300 nombres o contienen dos de los 7.100 apellidos más frecuentes según el INE, más listas hechas a mano para Ecuador, Colombia, México y Argentina.

Los lugares que parecen nombres («Santiago de Compostela», «Palacio de la Magdalena») se mantienen.

## Resultados medidos

La medición usa 13 documentos realistas en español con datos inventados y 5 textos sin datos personales (`npm run eval`, casos en [eval/](eval)). Los documentos son:
- contratos de alquiler;
- informes médicos y de alta;
- una carta de despido y un chat de WhatsApp;
- una escritura en mayúsculas;
- una demanda, correos de RR. HH. y un parte de accidente;
- una nómina, un alta hospitalaria en gallego, un aviso de comunidad en Barcelona y un requerimiento de Hacienda;
- la transcripción de una llamada.

Las dos métricas son:
- **Cobertura**: la parte de los datos sensibles que ya no aparece en el resultado.
- **Contexto**: la parte de lo que debe sobrevivir que sigue apareciendo: importes, fechas, diagnósticos, ciudades y términos jurídicos.

| Conjunto | Documentos | Escrito | Primera medición | Ahora |
|---|---|---|---|---|
| Desarrollo | 5 | mientras se escribían las reglas | 91,3 % de cobertura (42/46) · 100 % de contexto (25/25) | 100 % · 100 % |
| Reserva | 3 | antes de ajustar nada | 94,4 % (34/36) · 86,7 % (13/15) | 100 % · 100 % |
| Ciego | 5 | con las reglas ya terminadas | 85,7 % (36/42) · 89,3 % (25/28) | 100 % · 100 % |
| Limpio (sin datos personales) | 5 textos, 567 palabras | tras añadir el léxico del INE | 4 falsos positivos | 0 |
| Ecuador y Colombia | 5 | junto con las reglas de Ecuador y Colombia | 73,1 % de cobertura (49/67) · 90,0 % de contexto (27/30), con el motor tal como era antes de esas reglas | 100 % · 100 % |
| México | 4 | junto con las reglas de México | 58,3 % de cobertura (35/60) · 96,4 % de contexto (27/28), con el motor tal como era antes de esas reglas | 100 % · 100 % |
| Argentina | 5 | junto con las reglas de Argentina | 76,5 % de cobertura (65/85) · 97,1 % de contexto (34/35), con el motor tal como era antes de esas reglas | 100 % · 100 % |
| Limpio, Latinoamérica | 4 textos, 489 palabras | junto con las reglas | 1 | 0 |

### Cómo se midió

- Cada conjunto se midió una vez nada más escribirse. La **primera medición** es la estimación honesta para documentos que antifaz no ha visto nunca: **entre un 85 y un 95 % de los datos sensibles enmascarados, y algún falso positivo por cada mil palabras**.
- Después se corrigieron los fallos de cada primera medición con reglas generales, nunca a medida del caso. Por ejemplo:
  - nombres de nómina («APELLIDOS, NOMBRE»);
  - etiquetas en gallego y catalán;
  - «soy X» en una llamada;
  - ciudades que empiezan por un nombre;
  - un organismo público tomado por empresa.
- Un conjunto corregido deja de ser ciego, así que la columna **ahora** solo demuestra que nada ha empeorado.
- Todos los conjuntos se ejecutan en la CI: una fuga o un falso positivo rompe el build.
- El conjunto de Ecuador y Colombia se escribió **junto con** las reglas, así que su columna «ahora» solo demuestra que están cubiertos los formatos con los que se diseñó, no lo bien que generaliza; todavía no tiene medición ciega. Su 73,1 % es el «antes» honesto. Al ejecutarlo y probar con otras redacciones se encontraron y corrigieron un saludo («Señor Juez:») enmascarado como persona, una calle transversal que quedaba a la vista, un sufijo de empresa cortado por la mitad y «C.A.» (comunidad autónoma) tomada por una empresa en textos españoles.
- El conjunto de México sigue la misma lógica: se escribió junto con las reglas, así que su «ahora» no es una estimación ciega, y su 58,3 % es el «antes» honesto. Al ejecutarlo y probar con otras redacciones se encontraron y corrigieron una calle cuyo número se partía en dos («calle 72» leída como calle «7» y número «2»), una colonia que se tragaba la frase siguiente, «A.C.» («antes de Cristo») tomada por una empresa o una calle, dos empresas o dos personas unidas por «y» leídas como una sola, y la palabra de un marcador («MATRICULA») contando como contexto.
- El conjunto de Argentina sigue la misma lógica: se escribió junto con las reglas, así que su 76,5 % es el «antes» honesto y su «ahora» no es una estimación ciega. Al ejecutarlo y probar con otras redacciones se encontraron y corrigieron la característica de un teléfono que quedaba a la vista cuando un «llamar» cercano reforzaba una coincidencia más corta, una lista de ciudades («Rosario y Salta», «Mar del Plata y Rosario») tomada por una pareja de personas porque «Rosario» y «Mar» también son nombres de pila, el nombre de una municipalidad tomado por parte de una persona («Rosario y Municipalidad»), «Av. 9 de Julio» sin número tomada por «Av. 9» y, en la regla de Ecuador, una segunda avenida tomada por la bocacalle de la primera («Av. 9 de Julio 1000 y Av. de Mayo 500»).
- Los documentos los escribió el autor de las reglas. Los documentos reales son más difíciles: escaneos, tablas pegadas como texto, apodos y erratas. **Revisa siempre la tabla antes de compartir un documento enmascarado** y marca los falsos positivos con `antifaz excluir`.

## Configuración

Opcionalmente, un `antifaz.json` en la carpeta donde lo ejecutes (o `-c archivo`):

```json
{
  "always": { "ORGANIZACION": ["Proyecto Atlas"], "PERSONA": ["El Rubio"] },
  "never": ["Hacienda"],
  "keepPublicBodies": true,
  "threshold": 0.5
}
```

Las opciones son:
- `always`: enmascara tus propios términos (clientes, proyectos, apodos) con el tipo que quieras.
- `never`: deja términos sin enmascarar.
- `types`: limita el enmascarado a algunos tipos.
- `threshold` (0–1): equilibra cobertura y precisión.

`ANTIFAZ_VAULT` y `ANTIFAZ_PASSPHRASE` fijan la bóveda y su frase de paso.

## Seguridad y privacidad

- **Seudonimización, no anonimización.** Según el RGPD (art. 4.5), los datos seudonimizados siguen siendo datos personales: la bóveda y la tabla permiten reidentificar a todo el mundo. Guárdalas como los originales y nunca las compartas ni se las des a una IA. Lo que compartes son los documentos enmascarados.
- **Nada sale de tu equipo.** Sin llamadas de red, sin telemetría y sin descargar modelos. La página web solo escucha en 127.0.0.1 y comprueba en cada petición un token aleatorio y la cabecera `Host`.
- **Bóveda cifrada.** Usa scrypt (N=2¹⁷) y AES-256-GCM, así que una frase de paso incorrecta da error. Se escribe de forma atómica y solo tu usuario puede leerla.
- **Metadatos de Office.** Se borran el autor, el último editor, la empresa y el responsable de .docx, .pptx y .xlsx. El título y el asunto se enmascaran como el texto.
- **Cadena de suministro.** Sin dependencias de ejecución; las versiones se publican desde GitHub Actions con procedencia de npm. Ver [SECURITY.md](SECURITY.md).

## Limitaciones

- **Un marcador vuelve como la forma más completa del nombre.** «López» en un documento se restaura
  como «María López Torres» si esa es la forma más completa que antifaz ha visto de esa persona.
- **Género y número.** Una IA que escribe «el [PERSONA_1]» no puede saber que es una mujer.
  `ANTIFAZ.md` le pide fórmulas neutras, pero revisa lo que vuelve.
- **Los PDF e imágenes que genere la IA no se pueden restaurar.** Pídele .docx, .md o .html.
- **Solo texto.**
  - Los PDF escaneados necesitan OCR antes (`ocrmypdf -l spa entrada.pdf salida.pdf`).
  - No se tocan imágenes, fotos ni firmas dentro de los documentos.
  - Los PDF se leen con `pdftotext` de poppler y se guardan como texto.
- **Reglas y diccionarios, no un modelo.** Puede escaparse un nombre extranjero poco común que aparezca solo, sin tratamiento, etiqueta ni saludo. Sus menciones posteriores se detectan una vez está en la bóveda.
- **Los cuasi-identificadores se quedan.** «La única cardióloga de un pueblo de 300 habitantes» puede identificar a alguien sin dar su nombre. antifaz enmascara identificadores, no cada detalle de una historia.
- **Un nombre de pila suelto solo se enlaza dentro de su documento.** «Marta» en otro documento recibe su propio marcador, porque unirla a «Marta Gil Ruiz» sería adivinar.
- **Ecuador, Colombia, México y Argentina son nuevos.** Sus listas de nombres están hechas a mano (unos cientos de nombres y apellidos cada uno), no son estadísticas como las del INE para España, así que un nombre poco común suelto en una frase se escapa con más facilidad. Las cédulas colombianas no tienen dígito de control: se detectan tras su etiqueta («C.C.», «cédula…») y nunca solas. Un número suelto de 10 dígitos que empieza por 3 se toma por un móvil. En México, un grupo de diez dígitos como `722 123 4567` se toma por un teléfono, un número suelto con forma de CLABE solo se detecta si su código de banco existe (002–072, 102–168, 600–689, 706–722, 901–999) y su dígito de control cuadra, y un RFC suelto si su fecha existe y su dígito de control cuadra (tras la etiqueta «RFC» se acepta cualquier forma). En Argentina, una calle escrita sin «calle» (`Bartolomé Mitre 434`) solo se detecta tras palabras que dicen dónde vive alguien («domicilio en», «vive en»…), el CVU de una billetera y el DNI se detectan por su etiqueta y nunca solos (`12.345.678` también es un importe), un número suelto de 11 dígitos solo se toma por un CUIT si cuadran su prefijo y su dígito de control (le pasa al 0,6 % de los números al azar) y un CBU suelto necesita los dos dígitos de control (0,9 %).

## Próximamente

- **Más Latinoamérica**, un país por archivo en `src/countries/`: Chile (RUT), Perú (DNI, RUC, CCI) y después Uruguay, Bolivia, Paraguay, Venezuela y Centroamérica.
- **Estadísticas de nombres** del registro civil de cada país, como las del INE para España, para sustituir las listas hechas a mano de Ecuador, Colombia, México y Argentina.

## Como librería

```ts
import { Masker, Vault } from "antifaz";

const vault = await Vault.open("caso.vault", process.env.ANTIFAZ_PASSPHRASE ?? null);
const masker = new Masker(vault, { never: ["Hacienda"] });
const { text, findings } = masker.mask(documento, "demanda.txt");
const respuesta = vault.restore(respuestaDeLaIA).text;
await vault.save();
```

## Desarrollo

```bash
npm ci
npm run verify   # tipos, Biome (lint + complejidad cognitiva), knip, jscpd, tests con cobertura
npm run eval     # resultados de detección; -- --show imprime cada caso enmascarado
npm run lexicon -- <carpeta con los CSV del INE>   # regenera src/lexicon/ine.ts
```

Los nombres y apellidos proceden del INE (Instituto Nacional de Estadística), *Nombres y apellidos
más frecuentes*, Padrón continuo.

## Licencia

[MIT](LICENSE) © Oscar Vinueza
