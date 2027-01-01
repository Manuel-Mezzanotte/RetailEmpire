// Chi abita nel quartiere (CL-02): donna o uomo, nome e cognome. Escono dal seme della partita e dal numero del gruppo, e non si salvano mai.
// Sono gli stessi in italiano e in inglese. Gli elenchi non si toccano più, nemmeno per aggiungere un nome in fondo: Elena cambierebbe nome.
// Lo blocca tests/shared/names.test.ts.
import { pick, STREAM } from './dice'

/** Un cognome sta con i nomi che si sentono insieme a lui. Più cognomi ha un'origine, più gente viene da lì. */
interface Origin { readonly women: readonly string[]; readonly men: readonly string[]; readonly surnames: readonly string[] }
const origin = (women: string, men: string, surnames: string): Origin => ({ women: women.split(', '), men: men.split(', '), surnames: surnames.split(', ') })

export const ORIGINS: readonly Origin[] = [
  // Italia
  origin(
    'Adele, Adriana, Agnese, Alba, Alessandra, Alessia, Alice, Amalia, Angela, Angelica, Anita, Anna, Annalisa, Antonella, Antonia, Arianna, Asia, Aurora, ' +
    'Barbara, Beatrice, Bianca, Bruna, Camilla, Carla, Carlotta, Carmela, Carolina, Caterina, Cecilia, Chiara, Cinzia, Clara, Claudia, Concetta, ' +
    'Costanza, Cristina, Daniela, Debora, Denise, Diana, Donatella, Elena, Eleonora, Elisa, Elisabetta, Emanuela, Emilia, Emma, Enrica, Erica, Ester, Eva, ' +
    'Fabiana, Federica, Fiorella, Flavia, Franca, Francesca, Gabriella, Gaia, Gemma, Gilda, Ginevra, Gioia, Giorgia, Giovanna, Giulia, Giuliana, Giuseppina, ' +
    'Grazia, Greta, Ilaria, Ines, Irene, Irma, Isabella, Ivana, Katia, Lara, Laura, Lavinia, Letizia, Lia, Lidia, Liliana, Linda, Lisa, Livia, Loredana, ' +
    'Lorena, Lorenza, Luana, Lucia, Luciana, Luigia, Luisa, Maddalena, Manuela, Mara, Marcella, Margherita, Maria, Marianna, Marina, Marisa, Marta, Martina, ' +
    'Matilde, Melissa, Michela, Milena, Mirella, Miriam, Monica, Morena, Nadia, Natalia, Nicole, Nicoletta, Nina, Noemi, Nora, Olga, Olivia, Ornella, Paola, ' +
    'Patrizia, Piera, Raffaella, Rebecca, Renata, Rita, Roberta, Rosa, Rosanna, Rossella, Sabrina, Sandra, Sara, Silvana, Silvia, Simona, Sofia, ' +
    'Sonia, Stefania, Stella, Susanna, Tamara, Tania, Teresa, Tiziana, Valentina, Valeria, Vanessa, Vera, Veronica, Viola, Virginia, Vittoria, Viviana, Zoe',
    'Achille, Adriano, Alberto, Aldo, Alessandro, Alessio, Alex, Alfonso, Alfredo, Amedeo, Andrea, Angelo, Antonio, Armando, Arturo, Attilio, Augusto, ' +
    'Aurelio, Bernardo, Biagio, Bruno, Carlo, Carmine, Cesare, Ciro, Claudio, Corrado, Cosimo, Cristian, Cristiano, Damiano, Daniele, Danilo, Dario, Davide, ' +
    'Diego, Domenico, Donato, Edoardo, Elia, Elio, Emanuele, Enea, Ennio, Enrico, Enzo, Ernesto, Ettore, Eugenio, Ezio, Fabio, Fabrizio, Fausto, Federico, ' +
    'Felice, Ferdinando, Filippo, Flavio, Francesco, Franco, Gabriele, Gaetano, Gennaro, Gerardo, Giacomo, Gianluca, Gianni, Gilberto, Gino, Gioele, ' +
    'Giordano, Giorgio, Giovanni, Giuliano, Giulio, Giuseppe, Graziano, Guglielmo, Guido, Igor, Ivan, Ivano, Jacopo, Leonardo, Lorenzo, Luca, Luciano, Lucio, ' +
    'Luigi, Manuel, Marcello, Marco, Mariano, Mario, Massimo, Matteo, Mattia, Maurizio, Mauro, Michele, Mirko, Moreno, Nicola, Nicolò, Orazio, Oreste, Oscar, ' +
    'Osvaldo, Pasquale, Piero, Pietro, Raffaele, Remo, Renato, Renzo, Riccardo, Rino, Roberto, Rocco, Rodolfo, Romeo, Ruggero, Salvatore, Samuele, Sandro, ' +
    'Santo, Sebastiano, Sergio, Silvano, Silvio, Simone, Stefano, Teodoro, Thomas, Tiziano, Tommaso, Tullio, Ubaldo, Ugo, Umberto, Valerio, Vincenzo, Vito, ' +
    'Vittorio, Walter',
    'Abate, Adami, Aiello, Alberti, Aliberti, Aloisi, Altieri, Amadei, Angelini, Anselmi, Arena, Arrigoni, Artioli, Astolfi, Attanasio, Avanzi, Azzolini, ' +
    'Baldi, Baldini, Balestra, Balestri, Ballarini, Barbato, Barberis, Barsotti, Bartolini, Bassi, Battistella, Bedini, Bellomo, Beltrame, Benedetti, ' +
    'Benetti, Bergamini, Bernardini, Bertelli, Bertolini, Bertoni, Bettoni, Bianchi, Bianchini, Bianco, Biasi, Biffi, Bini, Bisi, Bolognini, Bonaccorsi, ' +
    'Bonacina, Bonanno, Bonetti, Bonfanti, Boni, Bordoni, Borrelli, Borsari, Bortolotti, Bosco, Bosi, Bottari, Bozzi, Branca, Breda, Brescia, Bresciani, ' +
    'Brighi, Brivio, Brogi, Brunelli, Brunetti, Bruschi, Bucci, Bulgarelli, Burgio, Busetti, Caccia, Cafiero, Cairoli, Calabrese, Caldera, Callegari, ' +
    'Camerini, Campagna, Campana, Campi, Campisi, Campo, Canale, Canali, Canepa, Cantoni, Capasso, Capelli, Capitani, Caporale, Cappelletti, Cappelli, ' +
    'Capra, Capuano, Caputo, Carbone, Cardella, Carletti, Carli, Carlini, Carminati, Carnevale, Carrara, Carraro, Casadei, Casagrande, Casale, Casali, ' +
    'Cascio, Castagna, Castaldi, Castellani, Castelli, Catalano, Cattani, Cavagna, Cavaliere, Cavallo, Cavicchi, Ceccarelli, Cecchini, Celli, Ceresa, ' +
    'Cerioni, Cerri, Cerutti, Cesari, Chiodi, Ciani, Cimino, Cinelli, Cipriani, Cirillo, Cocco, Colella, Coletti, Colli, Collina, Colombini, Colombo, ' +
    'Comi, Contini, Cordero, Corradi, Corsini, Corti, Cossu, Costantini, Cottini, Cozzi, Cremonesi, Crespi, Cristofori, Cuomo, D’Agostino, D’Alessandro, ' +
    'D’Amato, D’Ambrosio, D’Andrea, D’Angelo, D’Antonio, D’Elia, D’Errico, Dal Pozzo, Dalla Costa, De Angelis, De Carlo, De Marchi, De Marco, De Rosa, ' +
    'De Santis, De Simone, De Stefano, De Vita, Deiana, Del Bianco, Del Monte, Delfino, Demuro, Di Bella, Di Biase, Di Carlo, Di Donato, Di Fiore, ' +
    'Di Giacomo, Di Marco, Di Martino, Di Stefano, Donati, Dondi, Donini, Dotti, Durante, Ermini, Fabbri, Fabiani, Fabris, Facchini, Fadda, Falconi, ' +
    'Fanti, Fantini, Fantoni, Farina, Fasano, Fattori, Favaro, Fedeli, Felici, Ferrarini, Ferrario, Ferraro, Ferretti, Filippi, Fioravanti, Fiorentini, ' +
    'Fiorini, Fois, Fontanella, Forni, Forte, Franzini, Franzoni, Fumagalli, Fusco, Gabrielli, Gaggioli, Galimberti, Galletti, Gallo, Gandolfi, Garofalo, ' +
    'Gaspari, Gasparini, Gentili, Gerosa, Ghezzi, Ghidini, Giacobbe, Giacomelli, Giacomini, Giglio, Giorgetti, Giorgi, Giusti, Gobbi, Grassi, Greco, ' +
    'Grilli, Grossi, Guarino, Guerrieri, Guerrini, Guida, Guidi, Iacono, Innocenti, La Rosa, Lai, Lamberti, Landi, Lanza, Lanzi, Lazzarini, Lelli, ' +
    'Leonardi, Leoni, Licata, Liguori, Lodi, Lolli, Lombardi, Lorenzetti, Lorenzi, Lucchesi, Lucchini, Luciani, Lupo, Macchi, Maffei, Maggi, Maggiore, ' +
    'Magri, Mainardi, Malagoli, Maltese, Manca, Mancuso, Manzi, Marangoni, Marcelli, Marchetti, Marchi, Mariani, Marino, Mariotti, Marongiu, Marra, ' +
    'Martinelli, Martino, Masala, Masi, Massari, Mattioli, Mauri, Mazza, Mazzanti, Mazzei, Mazzoni, Melchiorri, Mele, Meli, Melis, Menegatti, Merlini, ' +
    'Micheli, Migliore, Milanesi, Minelli, Moi, Monaco, Mondini, Montanari, Montesi, Morelli, Moretto, Morini, Moroni, Mosca, Moschini, Motta, Mura, ' +
    'Muratori, Musso, Napoli, Nardi, Nardini, Natali, Nava, Nicoletti, Nieddu, Novelli, Oliva, Olivari, Olivieri, Orrù, Ottaviani, Ottolini, Pace, Paci, ' +
    'Padovani, Pagani, Pagano, Pagliari, Pala, Palazzi, Palermo, Palmieri, Palumbo, Panzeri, Paoletti, Papa, Pardini, Parente, Pasini, Pasquali, Pastore, ' +
    'Patti, Pavan, Pavesi, Pedretti, Pedrini, Pellegrino, Pellizzari, Perego, Perini, Perotti, Perri, Perrone, Persico, Pesce, Pesenti, Pezzoli, Piazza, ' +
    'Piccolo, Pini, Pinna, Pinto, Piras, Pirovano, Pisano, Piva, Poletti, Politi, Porcu, Porta, Prati, Puglisi, Quadri, Quaranta, Ratti, Ravelli, Restivo, ' +
    'Riboldi, Ricciardi, Rigamonti, Righetti, Righi, Rinaldi, Rizzi, Rocchi, Roda, Romani, Rosati, Rossetti, Rossi, Rotondi, Ruffini, Sabatini, Sacchi, ' +
    'Sacco, Sanna, Santagata, Santangelo, Santi, Santini, Saporiti, Sarti, Sassi, Savini, Scala, Scalise, Scotti, Secchi, Serafini, Serpi, Severi, ' +
    'Siviero, Solari, Sorrentino, Spada, Spadaro, Spano, Sperandio, Spina, Spinelli, Stefani, Storti, Taddei, Tagliabue, Tagliaferri, Tamburini, Tanda, ' +
    'Tarozzi, Tassi, Terranova, Testa, Tironi, Tofani, Tola, Tomasi, Torre, Torri, Traverso, Trentini, Tucci, Turrini, Ubaldi, Urso, Usai, Vacca, Vaccaro, ' +
    'Valenti, Valentini, Valle, Vanzini, Varriale, Vassallo, Venturi, Venturini, Viale, Vicini, Vigna, Villani, Vitale, Vitali, Volpe, Volpi, Zaccaria, ' +
    'Zago, Zambelli, Zamboni, Zanella, Zanetti, Zanin, Zanini, Zanotti, Zedda, Zini, Zito, Zonta, Zoppi, Zucca, Zuccaro, Zucchi',
  ),
  // Romania e Moldavia
  origin(
    'Alina, Ana, Andreea, Corina, Cristina, Daniela, Elena, Gabriela, Ioana, Irina, Larisa, Mihaela, Monica, Nicoleta, Oana, Ramona, Roxana, Simona',
    'Adrian, Alexandru, Andrei, Bogdan, Catalin, Ciprian, Constantin, Cosmin, Cristian, Daniel, Florin, Gabriel, Ionut, Marius, Mihai, Radu, Stefan, Vasile',
    'Ceban, Ciobanu, Dumitru, Lungu, Marin, Munteanu, Popescu, Rusu, Stoica, Ungureanu',
  ),
  // Albania
  origin(
    'Albana, Ardita, Blerina, Drita, Elira, Entela, Erjona, Ilda, Jonida, Klea, Lindita, Majlinda, Mirela, Ornela, Sidorela, Suela, Valbona, Vjollca',
    'Agron, Alban, Altin, Arben, Ardit, Artan, Besnik, Bledar, Dritan, Edmond, Erion, Florian, Genti, Ilir, Klajdi, Luan, Mentor, Saimir',
    'Bardhi, Dervishi, Gjoni, Hoxha, Kola, Leka, Muca, Prifti, Zeneli',
  ),
  // Marocco, Tunisia, Egitto
  origin(
    'Aicha, Amal, Amina, Asma, Fatima, Hanane, Imane, Khadija, Laila, Malika, Mariam, Nadia, Naima, Rachida, Salma, Samira, Yasmin, Zineb',
    'Abdelkader, Ahmed, Ali, Amir, Anass, Ayoub, Hamza, Hassan, Ibrahim, Ismail, Karim, Khalid, Mohamed, Mustafa, Omar, Rachid, Samir, Youssef',
    'Alaoui, Amrani, Benali, Bennani, El Idrissi, El Mansouri, Khalil, Lahlou, Tahiri',
  ),
  // Cina: chi è cresciuto qui ha spesso un nome italiano
  origin(
    'Anna, Chiara, Elisa, Giulia, Hui, Jing, Lucia, Mei, Sara, Sofia, Xiaoli, Xin, Yan, Ying, Yue',
    'Alessandro, Andrea, Bo, Feng, Hao, Jian, Jun, Luca, Marco, Matteo, Ming, Simone, Tao, Wei, Yong',
    'Chen, Huang, Liu, Wang, Xu, Zhang, Zheng, Zhou',
  ),
  // Ucraina
  origin(
    'Alina, Halyna, Hanna, Inna, Iryna, Kateryna, Larysa, Liudmyla, Mariya, Nataliya, Oksana, Olena, Svitlana, Tetyana, Yuliya',
    'Andriy, Artem, Bohdan, Dmytro, Ihor, Ivan, Maksym, Mykola, Oleh, Oleksandr, Pavlo, Roman, Serhiy, Taras, Yuriy',
    'Fedorenko, Hnatiuk, Kovalenko, Kushnir, Marchenko, Panchenko, Savchuk',
  ),
  // Perù, Ecuador, Filippine
  origin(
    'Carmen, Daniela, Diana, Gabriela, Gloria, Jessica, Karina, Lourdes, Luz, Maribel, Maricel, Mercedes, Milagros, Paola, Rosario, Rowena, Veronica, Yolanda',
    'Alejandro, Carlos, Cristian, Diego, Edgar, Eduardo, Fernando, Javier, Jorge, Juan, Luis, Manuel, Miguel, Ramon, Ricardo, Rodrigo, Victor, Walter',
    'Aguilar, Flores, Galvez, Huaman, Navarro, Paredes, Quispe, Tapia, Villanueva, Zambrano',
  ),
  // India
  origin(
    'Amrita, Anjali, Harpreet, Jasmin, Kiran, Mandeep, Manpreet, Navjot, Priya, Rani, Simran, Sunita',
    'Amit, Arjun, Baljit, Gurpreet, Harjit, Jaspreet, Manjit, Rajesh, Ravi, Sandeep, Sukhdev, Vijay',
    'Dhillon, Gill, Kumar, Sandhu, Sharma, Singh',
  ),
  // Bangladesh e Pakistan
  origin(
    'Anika, Asma, Ayesha, Farzana, Nasima, Nasrin, Nusrat, Rukhsana, Sadia, Sana, Shirin, Taslima',
    'Abdul, Asif, Habib, Imran, Iqbal, Jahangir, Kamal, Rafiq, Salman, Shahid, Sohel, Zahid',
    'Hossain, Islam, Malik, Miah, Rahman, Uddin',
  ),
  // Senegal
  origin(
    'Adama, Aida, Aminata, Astou, Awa, Bineta, Coumba, Fatou, Khady, Mariama, Ndeye, Sokhna',
    'Abdou, Alioune, Babacar, Ibrahima, Lamine, Malick, Mamadou, Modou, Moussa, Ousmane, Samba, Serigne',
    'Diagne, Diop, Fall, Faye, Gueye, Ndiaye',
  ),
  // Nigeria
  origin(
    'Blessing, Chioma, Favour, Gift, Grace, Joy, Mercy, Ngozi, Patience, Precious',
    'Chidi, Emeka, Emmanuel, Felix, Godwin, Kelvin, Osas, Samuel, Sunday, Victor',
    'Eze, Igbinovia, Okafor, Okoro, Osagie',
  ),
]
const FAMILIES = ORIGINS.flatMap(({ women, men, surnames }) => surnames.map((surname) => ({ women, men, surname })))

/** Chi fa la spesa per un gruppo. `woman` serve alle parole («Studentessa») e ai vestiti, che devono andare d'accordo con il nome. */
export interface Neighbour { readonly woman: boolean; readonly name: string }
/** Il gruppo numero `group` della partita nata con quel seme: sempre la stessa persona. Per un ladro il numero è quello di regole.md, 4. */
export function whoIs(seed: number, group: number): Neighbour {
  const one = (from: number, draw: number): number => pick(from, seed, STREAM.name, group, draw)
  const woman = one(2, 0) === 0, { women, men, surname } = FAMILIES[one(FAMILIES.length, 1)], names = woman ? women : men
  return { woman, name: `${names[one(names.length, 2)]} ${surname}` }
}
