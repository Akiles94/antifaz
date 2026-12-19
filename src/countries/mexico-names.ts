// Given names, surnames and places of Mexico, lower case and without accents. Hand-made, not
// statistical: they cover what is typical of Mexico and are not complete. A full name is also
// found when it starts with a known given name or holds two known surnames, and every later
// mention is then found by the vault (see src/lexicon/names.ts).

export const MX_GIVEN = `
cuauhtemoc xochitl itzel citlali citlalli yaretzi yazmin jazmin lupita maricruz marisela ofelia
brenda yadira abigail ivonne yolotzin tonatiuh netzahualcoyotl heriberto filiberto gumaro porfirio
evaristo eulogio eleazar nabor nemesio onesimo rutilio tereso juventino refugio hiram aldair yahir
gael dante brandon rufino bernabe crescencio chuy lupe beto tere lety griselda araceli berenice
dulce guadalupe itzayana ixchel metztli nayeli quetzalli tlaloc xitlali yoselin zaira
`;

export const MX_SURNAMES = `
cuevas ayala zepeda cisneros villasenor ibarra alcantara bautista contreras escamilla galvan
higuera jaimes najera olvera quezada rangel solis trevino valdez zavala sepulveda rodarte barrera
bernal camacho carranza castaneda cardenas covarrubias davalos enriquez esquivel estrada
figueroa garza gaytan guzman heredia jauregui ledesma lemus loera magana manriquez mireles
mondragon montoya murillo ochoa olguin ontiveros pedroza plascencia quiroz rascon robledo saldana
salgado santillan tapia tellez tejeda urena valenzuela vallejo velazquez verduzco villegas zamudio
zuniga
`;

/** Given names that are also places or streets: alone, they are not taken for a person. */
export const MX_AMBIGUOUS = `
guadalupe refugio concepcion
`;

export const MX_PLACES = `
mexico, ciudad de mexico, cdmx, d.f., estado de mexico, edomex, aguascalientes, baja california,
baja california sur, campeche, chiapas, chihuahua, coahuila, colima, guanajuato, jalisco,
michoacan, nayarit, nuevo leon, oaxaca, puebla, queretaro, quintana roo, san luis potosi, sinaloa,
sonora, tabasco, tamaulipas, tlaxcala, veracruz, yucatan, zacatecas,
guadalajara, zapopan, tlaquepaque, tonala, monterrey, san pedro garza garcia, san nicolas de los
garza, apodaca, guadalupe nuevo leon, tijuana, mexicali, ensenada, merida, cancun, playa del
carmen, cozumel, toluca, morelia, saltillo, culiacan, mazatlan, hermosillo, acapulco, cuernavaca,
pachuca, tuxtla gutierrez, villahermosa, torreon, reynosa, nuevo laredo, ciudad victoria, tampico,
xalapa, orizaba, coatzacoalcos, aguascalientes, leon de los aldama, irapuato, celaya, salamanca,
san miguel de allende, guanajuato capital, san cristobal de las casas, tapachula, oaxaca de
juarez, ciudad juarez, la paz, los cabos, cabo san lucas, puerto vallarta, tepic, colima capital,
tlalnepantla, naucalpan, ecatepec, nezahualcoyotl, chimalhuacan, atizapan, texcoco, chalco,
coyoacan, iztapalapa, tlalpan, xochimilco, azcapotzalco, cuajimalpa, iztacalco, tlahuac, milpa
alta, polanco, condesa, roma norte, narvarte, napoles, santa fe, lomas de chapultepec, del valle
`;
