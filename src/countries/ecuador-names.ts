// Given names, surnames and places of Ecuador, lower case and without accents. Hand-made, not
// statistical: they cover what is typical of Ecuador and are not complete. A full name is also
// found when it starts with a known given name or holds two known surnames, and every later
// mention is then found by the vault (see src/lexicon/names.ts).

export const EC_GIVEN = `
wilson washington galo edison byron fabricio patricio xavier henry jefferson kleber klever holger
rolando lenin freddy jimmy jhonny johnny danny wellington eddy edwin stalin franklin vinicio milton
nelson hernan ramiro efrain marlon bryan brayan jhon jonathan darwin dennis denis joffre ronald
ronny romel rommel oswaldo walter william willian yandri marcelo mauricio gonzalo anibal bolivar
narcisa mayra gladys jenny jessenia veronica silvana ximena paulina gabriela jessica karla maritza
johanna nancy janeth digna piedad alexandra fanny mercy betty norma tatiana shirley erika elizabeth
katherine kathy lissette lisseth maribel marcia marlene mireya mariuxi nathaly nataly yadira
yesenia rocio miriam lorena liliana lourdes leonor mariela marjorie monserrath rosario
`;

export const EC_SURNAMES = `
cevallos guaman quispe chicaiza tipan andrade villacis zambrano intriago loor macias alcivar
cedeno parraga chavez pincay tigua toapanta criollo chimbo cajamarca naula lojano pillajo pilatuna
llumiquinga yanez jacome proano narvaez moreira mieles plua tomala villamar salcedo pazmino
garzon armijos jaramillo ordonez vivanco sarango minga yungan morocho shuguli sisalima sinchi
tenesaca bermeo penafiel alban arevalo baez benalcazar carrion davila endara galarza jativa larrea
lozada montenegro moscoso noboa orbe quishpe rivadeneira santacruz tufino ulloa valarezo vasconez
viteri zurita sandoval teran
`;

/** Given names that are also places or streets: alone, they are not taken for a person. */
export const EC_AMBIGUOUS = `
bolivar washington franklin wellington
`;

export const EC_PLACES = `
ecuador, quito, guayaquil, cuenca, ambato, loja, ibarra, manta, machala, riobamba, latacunga,
tulcan, portoviejo, babahoyo, quevedo, milagro, duran, samborondon, azogues, guaranda, macas, tena,
puyo, otavalo, cotacachi, esmeraldas, santo domingo, santo domingo de los tsachilas, santa elena,
salinas, la libertad, playas, daule, ventanas, cayambe, sangolqui, ruminahui, pedro vicente
maldonado, nueva loja, zamora, el coca, francisco de orellana, bahia de caraquez, montecristi,
jipijapa, chone, el carmen, la troncal, pasaje, naranjal, balzar, vinces, tumbaco, cumbaya, conocoto,
carapungo, calderon, la mariscal, la carolina, el batan, centro historico,
pichincha, guayas, azuay, canar, carchi, chimborazo, cotopaxi, el oro, imbabura, los rios, manabi,
morona santiago, napo, orellana, pastaza, sucumbios, tungurahua, zamora chinchipe, galapagos,
sierra, costa, oriente, amazonia, region insular
`;
