// Given names, surnames and places of Colombia, lower case and without accents. Hand-made, not
// statistical: they cover what is typical of Colombia and are not complete. A full name is also
// found when it starts with a known given name or holds two known surnames, and every later
// mention is then found by the vault (see src/lexicon/names.ts).

export const CO_GIVEN = `
juan camilo sebastian santiago mateo samuel nicolas andres felipe fernando jhon jhonatan jhonnatan
yeison jeison brayan bryan kevin cristian esteban stiven steven alexander alexander yeferson
deivid darwin wilson wilmer edwin fredy freddy hernan jairo nelson oswaldo alvaro gustavo fabio
edgar duvan yovany yobani jhoan anderson maicol neider sneider yilmer ferney leonardo leonel
octavio orlando ancizar arley arnulfo didier dilan elkin faber farid giovanni giovanny harold
harvey heiner hermes jader johan libardo lisandro nestor nixon norberto omar reinaldo rolando
saul teodoro ubaldo uriel wilder wilfer wilmar yamid yeimar yesid zair
valentina isabella mariana luisa camila daniela juliana paola yesenia yurley yuliana leidy johana
jhoana liliana marcela carolina martha nubia dary doris myriam miryam rubiela milena erika yaneth
yenny yamile ludy lucy mery maryluz marleny marlen nidia nohora omaira rosalba rosmira sirley
stella viviana wendy xiomara yolanda zulma angie katherine kelly lina maira mileidy nathalia
yulieth yuri zully
`;

export const CO_SURNAMES = `
cardona giraldo restrepo zapata ospina arango henao londono betancur betancurt betancourt echeverri
gaviria uribe mejia cadavid agudelo quintero patino bedoya hoyos posada bohorquez mosquera
renteria caicedo burbano chaves erazo narvaez rosero cuellar tovar pinzon camargo cifuentes
corredor barragan ardila mantilla pedraza canon yate meza pertuz palmera barraza ariza cantillo
asprilla benavides chamorro guevara meneses solarte realpe obando pineda pelaez botero correa
monsalve ocampo zuluaga marulanda rendon galeano lopera muriel ossa penagos saldarriaga serna
tabares vasquez
`;

/** Given names that are also places or streets: alone, they are not taken for a person. */
export const CO_AMBIGUOUS = `
bolivar sucre
`;

export const CO_PLACES = `
colombia, bogota, bogota d.c., medellin, cali, barranquilla, cartagena, cucuta, bucaramanga,
pereira, santa marta, ibague, manizales, villavicencio, pasto, monteria, neiva, armenia, sincelejo,
popayan, valledupar, tunja, florencia, riohacha, yopal, quibdo, soacha, bello, itagui, envigado,
sabaneta, rionegro, palmira, buenaventura, tulua, floridablanca, giron, piedecuesta, chia, cajica,
zipaquira, facatativa, fusagasuga, girardot, barrancabermeja, sogamoso, duitama, maicao, cienaga,
mocoa, leticia, arauca, san jose del guaviare, inirida, mitu, puerto carreno, san andres,
providencia, la ceja, marinilla, santa fe de antioquia, villa de leyva, barichara, jardin,
amazonas, antioquia, atlantico, boyaca, caldas, caqueta, casanare, cauca, cesar, choco, cordoba,
cundinamarca, guainia, guaviare, huila, la guajira, magdalena, meta, narino, norte de santander,
putumayo, quindio, risaralda, santander, tolima, valle del cauca, vaupes, vichada,
bolivar, sucre, eje cafetero, costa caribe, region andina, pacifico colombiano, llanos orientales
`;
