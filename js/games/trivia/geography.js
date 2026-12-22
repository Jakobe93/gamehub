// Trivia fact tables (see ../trivia-bank.js for the format). One line is one group of alike facts: wrong answers come from
// the same line first. key=answer; key=answer; ...
export default [
{ id: 'capital', cat: 'Geography', q: 'What is the capital of {k}?', rows: `
France=Paris;Germany=Berlin;Italy=Rome;Belgium=Brussels;Austria=Vienna;Netherlands=Amsterdam;Luxembourg=Luxembourg City;Greece=Athens;Malta=Valletta;Monaco=Monaco;Andorra=Andorra la Vella;Liechtenstein=Vaduz;San Marino=San Marino;the United Kingdom=London
Sweden=Stockholm;Denmark=Copenhagen;Finland=Helsinki;Iceland=Reykjavik;Estonia=Tallinn;Latvia=Riga;Lithuania=Vilnius
Poland=Warsaw;Hungary=Budapest;Romania=Bucharest;Bulgaria=Sofia;Czechia=Prague;Slovakia=Bratislava;Slovenia=Ljubljana;Croatia=Zagreb;Serbia=Belgrade;Bosnia and Herzegovina=Sarajevo;Albania=Tirana;North Macedonia=Skopje;Montenegro=Podgorica;Moldova=Chișinău;Ukraine=Kyiv;Belarus=Minsk;Russia=Moscow
Cyprus=Nicosia;Georgia (the country)=Tbilisi;Armenia=Yerevan;Azerbaijan=Baku;Kazakhstan=Astana;Uzbekistan=Tashkent;Turkmenistan=Ashgabat;Kyrgyzstan=Bishkek;Tajikistan=Dushanbe
Iran=Tehran;Iraq=Baghdad;Syria=Damascus;Lebanon=Beirut;Jordan=Amman;Saudi Arabia=Riyadh;Yemen=Sana'a;Oman=Muscat;Qatar=Doha;Bahrain=Manama;Kuwait=Kuwait City;the United Arab Emirates=Abu Dhabi;Afghanistan=Kabul
India=New Delhi;Pakistan=Islamabad;Bangladesh=Dhaka;Nepal=Kathmandu;Bhutan=Thimphu;Maldives=Malé;China=Beijing;Mongolia=Ulaanbaatar;North Korea=Pyongyang
Cambodia=Phnom Penh;Laos=Vientiane;Malaysia=Kuala Lumpur;the Philippines=Manila;Singapore=Singapore;Brunei=Bandar Seri Begawan;Myanmar=Naypyidaw;Timor-Leste=Dili
Algeria=Algiers;Tunisia=Tunis;Libya=Tripoli;Sudan=Khartoum;South Sudan=Juba;Ethiopia=Addis Ababa;Eritrea=Asmara;Djibouti=Djibouti;Somalia=Mogadishu;Uganda=Kampala;Rwanda=Kigali;Burundi=Gitega;Tanzania=Dodoma
Nigeria=Abuja;Ghana=Accra;Senegal=Dakar;Mali=Bamako;Niger=Niamey;Chad=N'Djamena;Burkina Faso=Ouagadougou;Guinea=Conakry;Guinea-Bissau=Bissau;Sierra Leone=Freetown;Liberia=Monrovia;Ivory Coast=Yamoussoukro;Togo=Lomé;Benin=Porto-Novo;Gambia=Banjul;Mauritania=Nouakchott;Cape Verde=Praia
Cameroon=Yaoundé;Gabon=Libreville;the Democratic Republic of the Congo=Kinshasa;the Republic of the Congo=Brazzaville;the Central African Republic=Bangui;Angola=Luanda;Zambia=Lusaka;Zimbabwe=Harare;Malawi=Lilongwe;Mozambique=Maputo;Namibia=Windhoek;Botswana=Gaborone;Lesotho=Maseru;Madagascar=Antananarivo;Mauritius=Port Louis;Seychelles=Victoria;Comoros=Moroni;São Tomé and Príncipe=São Tomé
Mexico=Mexico City;Guatemala=Guatemala City;Belize=Belmopan;Honduras=Tegucigalpa;El Salvador=San Salvador;Nicaragua=Managua;Costa Rica=San José;Panama=Panama City
Cuba=Havana;Jamaica=Kingston;Haiti=Port-au-Prince;the Dominican Republic=Santo Domingo;the Bahamas=Nassau;Barbados=Bridgetown;Trinidad and Tobago=Port of Spain;Saint Lucia=Castries;Grenada=St. George's;Dominica=Roseau;Antigua and Barbuda=St. John's;Saint Kitts and Nevis=Basseterre;Saint Vincent and the Grenadines=Kingstown
Chile=Santiago;Colombia=Bogotá;Ecuador=Quito;Venezuela=Caracas;Uruguay=Montevideo;Paraguay=Asunción;Guyana=Georgetown;Suriname=Paramaribo
Fiji=Suva;Papua New Guinea=Port Moresby;Samoa=Apia;Tonga=Nuku'alofa;Vanuatu=Port Vila;the Solomon Islands=Honiara;Kiribati=Tarawa;Tuvalu=Funafuti;Palau=Ngerulmud;Micronesia=Palikir;the Marshall Islands=Majuro` },
{ id: 'city', cat: 'Geography', q: 'Which country is the city of {k} in?', rows: `
Barcelona=Spain;Marseille=France;Munich=Germany;Milan=Italy;Porto=Portugal;Antwerp=Belgium;Rotterdam=Netherlands;Salzburg=Austria;Geneva=Switzerland;Thessaloniki=Greece;Manchester=United Kingdom;Cork=Ireland;Seville=Spain;Lyon=France;Hamburg=Germany;Naples=Italy;Zurich=Switzerland;Glasgow=United Kingdom;Bruges=Belgium;Innsbruck=Austria;Galway=Ireland;Frankfurt=Germany;Venice=Italy;Nice=France;Valencia=Spain
Gothenburg=Sweden;Bergen=Norway;Aarhus=Denmark;Tampere=Finland;Tartu=Estonia;Kaunas=Lithuania;Malmö=Sweden;Trondheim=Norway;Odense=Denmark
Kraków=Poland;Gdańsk=Poland;Brno=Czechia;Split=Croatia;Dubrovnik=Croatia;Odesa=Ukraine;Lviv=Ukraine;St. Petersburg=Russia;Vladivostok=Russia;Cluj-Napoca=Romania;Debrecen=Hungary;Plovdiv=Bulgaria;Košice=Slovakia;Mostar=Bosnia and Herzegovina;Novosibirsk=Russia
Istanbul=Turkey;Izmir=Turkey;Dubai=United Arab Emirates;Mecca=Saudi Arabia;Jeddah=Saudi Arabia;Aleppo=Syria;Basra=Iraq;Isfahan=Iran;Kandahar=Afghanistan;Almaty=Kazakhstan;Samarkand=Uzbekistan;Batumi=Georgia
Mumbai=India;Kolkata=India;Karachi=Pakistan;Lahore=Pakistan;Shanghai=China;Osaka=Japan;Kyoto=Japan;Busan=South Korea;Ho Chi Minh City=Vietnam;Chiang Mai=Thailand;Mandalay=Myanmar;Cebu City=Philippines;Pokhara=Nepal;Hiroshima=Japan;Bengaluru=India;Guangzhou=China;Da Nang=Vietnam;Phuket=Thailand;Surabaya=Indonesia;Incheon=South Korea;Siem Reap=Cambodia;Chittagong=Bangladesh;Johor Bahru=Malaysia
Casablanca=Morocco;Alexandria=Egypt;Lagos=Nigeria;Cape Town=South Africa;Johannesburg=South Africa;Durban=South Africa;Mombasa=Kenya;Dar es Salaam=Tanzania;Abidjan=Ivory Coast;Oran=Algeria;Benghazi=Libya;Kumasi=Ghana;Bulawayo=Zimbabwe;Luxor=Egypt;Douala=Cameroon;Fez=Morocco;Kano=Nigeria
Guadalajara=Mexico;Cancún=Mexico;Tijuana=Mexico;Monterrey=Mexico;Rio de Janeiro=Brazil;São Paulo=Brazil;Medellín=Colombia;Cartagena=Colombia;Cusco=Peru;Guayaquil=Ecuador;Valparaíso=Chile;Córdoba=Argentina;Mendoza=Argentina;Maracaibo=Venezuela;Montego Bay=Jamaica;Salvador=Brazil;Cali=Colombia;Santiago de Cuba=Cuba;Punta del Este=Uruguay
Sydney=Australia;Melbourne=Australia;Perth=Australia;Brisbane=Australia;Auckland=New Zealand;Christchurch=New Zealand;Dunedin=New Zealand;Nadi=Fiji;Adelaide=Australia;Darwin=Australia` },
{ id: 'uscap', cat: 'Geography', q: 'What is the capital of the US state of {k}?', rows: `
Alabama=Montgomery;Arkansas=Little Rock;Florida=Tallahassee;Georgia=Atlanta;Kentucky=Frankfort;Louisiana=Baton Rouge;Mississippi=Jackson;North Carolina=Raleigh;South Carolina=Columbia;Tennessee=Nashville;Texas=Austin;Virginia=Richmond;West Virginia=Charleston;Oklahoma=Oklahoma City
Connecticut=Hartford;Delaware=Dover;Maine=Augusta;Maryland=Annapolis;Massachusetts=Boston;New Hampshire=Concord;New Jersey=Trenton;New York=Albany;Pennsylvania=Harrisburg;Rhode Island=Providence;Vermont=Montpelier
Illinois=Springfield;Indiana=Indianapolis;Iowa=Des Moines;Kansas=Topeka;Michigan=Lansing;Minnesota=Saint Paul;Missouri=Jefferson City;Nebraska=Lincoln;North Dakota=Bismarck;Ohio=Columbus;South Dakota=Pierre;Wisconsin=Madison
Alaska=Juneau;Arizona=Phoenix;California=Sacramento;Colorado=Denver;Hawaii=Honolulu;Idaho=Boise;Montana=Helena;Nevada=Carson City;New Mexico=Santa Fe;Oregon=Salem;Utah=Salt Lake City;Washington=Olympia;Wyoming=Cheyenne` },
{ id: 'usnick', cat: 'Geography', q: 'Which US state is known as the {k}?', rows: `
Sunshine State=Florida;Lone Star State=Texas;Golden State=California;Peach State=Georgia;Volunteer State=Tennessee;Bluegrass State=Kentucky;Pelican State=Louisiana;Magnolia State=Mississippi;Palmetto State=South Carolina;Tar Heel State=North Carolina;Old Dominion=Virginia;Mountain State=West Virginia;Sooner State=Oklahoma;Natural State=Arkansas
Empire State=New York;Garden State=New Jersey;Keystone State=Pennsylvania;Bay State=Massachusetts;Granite State=New Hampshire;Green Mountain State=Vermont;Pine Tree State=Maine;Ocean State=Rhode Island;Constitution State=Connecticut;First State=Delaware;Old Line State=Maryland
Hoosier State=Indiana;Buckeye State=Ohio;Badger State=Wisconsin;Hawkeye State=Iowa;Show-Me State=Missouri;Cornhusker State=Nebraska;Sunflower State=Kansas;Great Lakes State=Michigan;Land of 10,000 Lakes=Minnesota;Peace Garden State=North Dakota;Land of Lincoln=Illinois
Grand Canyon State=Arizona;Silver State=Nevada;Beehive State=Utah;Beaver State=Oregon;Evergreen State=Washington;Centennial State=Colorado;Gem State=Idaho;Last Frontier=Alaska;Aloha State=Hawaii;Land of Enchantment=New Mexico;Treasure State=Montana;Equality State=Wyoming` },
{ id: 'uscity', cat: 'Geography', q: 'Which US state is {k} in?', rows: `
Miami=Florida;Houston=Texas;New Orleans=Louisiana;Memphis=Tennessee;Louisville=Kentucky;Savannah=Georgia;Charlotte=North Carolina;Tampa=Florida;Dallas=Texas;Birmingham=Alabama;Myrtle Beach=South Carolina;Tulsa=Oklahoma;Key West=Florida;San Antonio=Texas;Orlando=Florida
Philadelphia=Pennsylvania;Baltimore=Maryland;Pittsburgh=Pennsylvania;Buffalo=New York;Newark=New Jersey;Atlantic City=New Jersey;New Haven=Connecticut;Salem, famous for its witch trials,=Massachusetts;Rochester (on Lake Ontario)=New York;Burlington (on Lake Champlain)=Vermont
Chicago=Illinois;Detroit=Michigan;Cleveland=Ohio;Milwaukee=Wisconsin;Minneapolis=Minnesota;St. Louis=Missouri;Duluth=Minnesota;Omaha=Nebraska;Cincinnati=Ohio;Green Bay=Wisconsin;Wichita=Kansas;Fargo=North Dakota;Grand Rapids=Michigan;Cedar Rapids=Iowa;Sioux Falls=South Dakota;Fort Wayne=Indiana
Los Angeles=California;San Francisco=California;Seattle=Washington;Las Vegas=Nevada;Tucson=Arizona;Albuquerque=New Mexico;Anchorage=Alaska;Reno=Nevada;Spokane=Washington;Roswell, of UFO fame,=New Mexico;San Diego=California;Boulder=Colorado;Billings=Montana;Provo=Utah;Eugene=Oregon` },
{ id: 'cancity', cat: 'Geography', q: 'Which province or territory is {k} in?', rows: `
Vancouver=British Columbia;Calgary=Alberta;Saskatoon=Saskatchewan;Brandon=Manitoba;Thunder Bay=Ontario;Montreal=Quebec;Moncton=New Brunswick;Sydney (the Canadian one)=Nova Scotia;Charlottetown=Prince Edward Island;Gander=Newfoundland and Labrador;Whitehorse=Yukon;Yellowknife=Northwest Territories;Iqaluit=Nunavut;Banff=Alberta;Whistler=British Columbia;Moose Jaw=Saskatchewan;Churchill, the polar bear capital,=Manitoba;Sudbury=Ontario;Gatineau=Quebec;Saint John=New Brunswick;Lunenburg=Nova Scotia;Summerside=Prince Edward Island;Corner Brook=Newfoundland and Labrador;Dawson City=Yukon;Inuvik=Northwest Territories;Kelowna=British Columbia;Red Deer=Alberta;Prince Albert=Saskatchewan;most of Flin Flon=Manitoba;Sault Ste. Marie=Ontario;Trois-Rivières=Quebec;Fredericton=New Brunswick;Tofino=British Columbia;Jasper=Alberta;Medicine Hat=Alberta;Fort McMurray=Alberta;Kamloops=British Columbia;Nanaimo=British Columbia;Prince George=British Columbia;Estevan=Saskatchewan;Thompson=Manitoba;Kenora=Ontario;Dryden=Ontario;Timmins=Ontario;Windsor, across the river from Detroit,=Ontario;Niagara Falls=Ontario;Sherbrooke=Quebec;Chicoutimi=Quebec;Bathurst=New Brunswick;Truro=Nova Scotia;Labrador City=Newfoundland and Labrador;Tuktoyaktuk=Northwest Territories;Drumheller, known for dinosaurs,=Alberta;Yarmouth=Nova Scotia;Swift Current=Saskatchewan;Kingston=Ontario;Rankin Inlet=Nunavut;Percé Rock=Quebec;Peggy's Cove=Nova Scotia;Gros Morne National Park=Newfoundland and Labrador;Algonquin Park=Ontario;Lake Louise=Alberta;the Cabot Trail=Nova Scotia;the Butchart Gardens=British Columbia;the Hopewell Rocks=New Brunswick;Green Gables=Prince Edward Island;the West Edmonton Mall=Alberta;the CN Tower=Ontario;the Château Frontenac=Quebec` },
{ id: 'landmark', cat: 'Geography', q: 'Which country would you visit to see {k}?', rows: `
the Eiffel Tower=France;the Colosseum=Italy;Stonehenge=United Kingdom;the Acropolis=Greece;the Sagrada Família=Spain;the Brandenburg Gate=Germany;the Leaning Tower of Pisa=Italy;the Little Mermaid statue=Denmark;the Atomium=Belgium;the Matterhorn from Zermatt=Switzerland;Neuschwanstein Castle=Germany;the Cliffs of Moher=Ireland;the Blue Lagoon hot spa=Iceland;the Alhambra=Spain;Mont-Saint-Michel=France;the Palace of Versailles=France;Big Ben=United Kingdom;Schönbrunn Palace=Austria;the windmills of Kinderdijk=Netherlands;the Belém Tower=Portugal;the Trevi Fountain=Italy;the Louvre=France;Edinburgh Castle=United Kingdom;the Blarney Stone=Ireland;the Giant's Causeway=United Kingdom;the Geirangerfjord=Norway;the Vasa Museum=Sweden;the island of Santorini=Greece;the Rijksmuseum=Netherlands
the Kremlin=Russia;Charles Bridge=Czechia;Bran Castle, linked to Dracula,=Romania;the Hagia Sophia=Turkey;Lake Bled=Slovenia;the Plitvice Lakes=Croatia;St. Basil's Cathedral=Russia;Széchenyi Thermal Bath=Hungary;Cappadocia's rock chimneys=Turkey;the Hermitage Museum=Russia;the Wieliczka Salt Mine=Poland
the Taj Mahal=India;the Forbidden City=China;Mount Fuji=Japan;Angkor Wat=Cambodia;the Burj Khalifa=United Arab Emirates;the Petronas Towers=Malaysia;Borobudur=Indonesia;the Terracotta Army=China;Ha Long Bay=Vietnam;the Golden Temple of Amritsar=India;the rock city of Petra=Jordan;the Fushimi Inari shrine gates=Japan;Marina Bay Sands=Singapore;the Shwedagon Pagoda=Myanmar;Sigiriya rock fortress=Sri Lanka;the Grand Palace in Bangkok=Thailand;Gyeongbokgung Palace=South Korea;the Tiger's Nest monastery=Bhutan;Persepolis=Iran;the Chocolate Hills=Philippines;the Kaaba=Saudi Arabia
the Great Sphinx=Egypt;Table Mountain=South Africa;Mount Kilimanjaro=Tanzania;the Avenue of the Baobabs=Madagascar;the Valley of the Kings=Egypt;the Rock-Hewn Churches of Lalibela=Ethiopia;the Maasai Mara reserve=Kenya;the Okavango Delta=Botswana;Robben Island=South Africa;the Abu Simbel temples=Egypt;the Serengeti National Park=Tanzania;the Great Mosque of Djenné=Mali;the Hassan II Mosque=Morocco
Chichén Itzá=Mexico;Christ the Redeemer=Brazil;the Statue of Liberty=United States;the Nazca Lines=Peru;Easter Island's stone heads=Chile;the Galápagos Islands=Ecuador;Angel Falls=Venezuela;Mount Rushmore=United States;the Uyuni Salt Flats=Bolivia;Sugarloaf Mountain=Brazil;the ruins of Tikal=Guatemala;the Perito Moreno Glacier=Argentina;the Arenal Volcano=Costa Rica;the Grand Canyon=United States;Old Faithful=United States;the Great Blue Hole=Belize;Teotihuacan=Mexico;the Torres del Paine peaks=Chile
Uluru=Australia;the Great Barrier Reef=Australia;the Sydney Opera House=Australia;Milford Sound=New Zealand;Hobbiton, the film set,=New Zealand;the Twelve Apostles sea stacks=Australia;Bondi Beach=Australia` },
{ id: 'currency', cat: 'Geography', never: ['US dollar'], q: 'What is the national currency of {k}?', rows: `
Japan=Yen;China=Yuan;South Korea=Won;India=Rupee;Thailand=Baht;Vietnam=Dong;the Philippines=Peso;Malaysia=Ringgit;Bangladesh=Taka;Mongolia=Tögrög;Cambodia=Riel;Laos=Kip;Myanmar=Kyat;Bhutan=Ngultrum;Kazakhstan=Tenge
the United Kingdom=Pound sterling;Switzerland=Swiss franc;Poland=Złoty;Hungary=Forint;Czechia=Koruna;Norway=Krone;Romania=Leu;Russia=Ruble;Ukraine=Hryvnia;Albania=Lek;Germany=Euro;Turkey=Lira;Ireland=Euro;Finland=Euro;Georgia (the country)=Lari;Armenia=Dram
South Africa=Rand;Nigeria=Naira;Kenya=Shilling;Ghana=Cedi;Ethiopia=Birr;Morocco=Dirham;Zambia=Kwacha;Botswana=Pula;Angola=Kwanza;Gambia=Dalasi;Mozambique=Metical;Saudi Arabia=Riyal;Jordan=Dinar;Kuwait=Dinar;Iran=Rial
Brazil=Real;Mexico=Peso;Peru=Sol;Guatemala=Quetzal;Costa Rica=Colón;Honduras=Lempira;Paraguay=Guaraní;Haiti=Gourde;Nicaragua=Córdoba;Venezuela=Bolívar;Panama=Balboa;Bolivia=Boliviano;Ecuador=US dollar` },
{ id: 'where', cat: 'Geography', q: 'Which continent is {k} on?', rows: `
the Gobi Desert=Asia;the Atacama Desert=South America;the Namib Desert=Africa;the Mojave Desert=North America;the Great Victoria Desert=Australia;Lake Victoria=Africa;Lake Titicaca=South America;the Mekong River=Asia;the Orinoco River=South America;the Zambezi River=Africa;the Mississippi River=North America;the Ganges River=Asia;the Rhine River=Europe;the Murray River=Australia;the Yukon River=North America;the Congo River=Africa;the Loire River=Europe;Mount Vinson=Antarctica;Mount Aconcagua=South America;Mont Blanc=Europe;K2=Asia;Mount Kosciuszko=Australia;the Atlas Mountains=Africa;the Pyrenees=Europe;the Appalachian Mountains=North America;the Karakoram range=Asia;the Carpathian Mountains=Europe;the Drakensberg range=Africa;Patagonia=South America;the Mackenzie River=North America;the Yangtze River=Asia;the Ross Ice Shelf=Antarctica;the Pampas=South America;the Black Forest=Europe;the Outback=Australia;Lake Malawi=Africa;Mount Erebus=Antarctica;Lake Winnipeg=North America;the Thar Desert=Asia` },
{ id: 'island', cat: 'Geography', q: 'Which country does {k} belong to?', rows: `
Sicily=Italy;Crete=Greece;Corsica=France;Majorca=Spain;Madeira=Portugal;Greenland=Denmark;Tenerife=Spain;Sardinia=Italy;Rhodes=Greece;the Azores=Portugal;the Isle of Skye=United Kingdom;Gotland=Sweden;Svalbard=Norway;Ibiza=Spain;the Faroe Islands=Denmark;the Shetland Islands=United Kingdom;Corfu=Greece
Bali=Indonesia;Hokkaido=Japan;Jeju=South Korea;Hainan=China;Sumatra=Indonesia;Okinawa=Japan;Koh Samui=Thailand;Palawan=Philippines;Langkawi=Malaysia;Luzon=Philippines;Java=Indonesia;Kyushu=Japan;Phu Quoc=Vietnam
Tasmania=Australia;Baffin Island=Canada;Vancouver Island=Canada;Zanzibar=Tanzania;Bermuda=United Kingdom;Puerto Rico=United States;Aruba=Netherlands;Martinique=France;Cozumel=Mexico;Cape Breton Island=Canada;Maui=United States;Tahiti=France;Manitoulin Island=Canada;Kangaroo Island=Australia;Stewart Island=New Zealand;Guam=United States;Ellesmere Island=Canada;Réunion=France` },
{ id: 'language', cat: 'Geography', never: ['French', 'English'], q: 'What is the main official language of {k}?', rows: `
Brazil=Portuguese;Argentina=Spanish;Haiti=Haitian Creole;Suriname=Dutch;Guyana=English;Austria=German;Mexico=Spanish;Angola=Portuguese;Senegal=French;Egypt=Arabic;Iran=Persian (Farsi);Ethiopia=Amharic;Cambodia=Khmer;Laos=Lao;Israel=Hebrew;Pakistan=Urdu;Nepal=Nepali;Bangladesh=Bengali;Greece=Greek;Hungary=Hungarian;Romania=Romanian;Iceland=Icelandic;Mozambique=Portuguese;Cuba=Spanish;Libya=Arabic;the Philippines, alongside English,=Filipino;Moldova=Romanian;Jamaica=English;Liechtenstein=German;Monaco=French` },
];
export const HAND = `
Geography|Which country has the longest coastline in the world?|Canada|Russia|Australia|Indonesia
Geography|Which two countries share the longest land border?|Canada and the United States|Russia and China|Chile and Argentina|India and Bangladesh
Geography|What is the world's highest waterfall?|Angel Falls|Niagara Falls|Victoria Falls|Iguazu Falls
Geography|What is the smallest ocean?|Arctic|Indian|Southern|Atlantic
Geography|What is the driest non-polar desert in the world?|Atacama|Sahara|Gobi|Mojave
Geography|Which country has the most time zones, counting its territories?|France|Russia|United States|China
Geography|How many time zones does China officially use?|1|3|5|8
Geography|Which line of latitude sits at 0 degrees?|The Equator|Tropic of Cancer|Prime Meridian|Arctic Circle
Geography|Which line of longitude sits at 0 degrees?|The Prime Meridian|The Equator|International Date Line|Tropic of Capricorn
Geography|In which part of London is the Prime Meridian marked?|Greenwich|Camden|Wimbledon|Brixton
Geography|What is the deepest known part of the ocean?|Mariana Trench|Puerto Rico Trench|Java Trench|Tonga Trench
Geography|Which African country was never a colony of a European power in the late-1800s scramble and defeated Italy at Adwa?|Ethiopia|Ghana|Kenya|Angola
Geography|Which country is completely surrounded by South Africa?|Lesotho|Botswana|Namibia|Zimbabwe
Geography|Which country is completely surrounded by the city of Rome?|Vatican City|San Marino|Monaco|Malta
Geography|Which South American country has coasts on both the Pacific and the Caribbean?|Colombia|Venezuela|Peru|Ecuador
Geography|Which two South American countries are landlocked?|Bolivia and Paraguay|Peru and Uruguay|Ecuador and Guyana|Chile and Suriname
Geography|Which river forms much of the border between the US and Mexico?|Rio Grande|Colorado|Pecos|Mississippi
Geography|The Suez Canal links the Mediterranean to which sea?|Red Sea|Black Sea|Caspian Sea|Arabian Sea
Geography|The Panama Canal links the Pacific to which ocean?|Atlantic|Indian|Arctic|Southern
Geography|Which sea lies between Italy and Croatia?|Adriatic|Aegean|Baltic|Ionian
Geography|Which sea lies between Greece and Turkey?|Aegean|Adriatic|Baltic|Red
Geography|Which body of water separates England from France?|English Channel|Irish Sea|Bay of Biscay|North Channel
Geography|Which mountain range separates France from Spain?|Pyrenees|Alps|Apennines|Carpathians
Geography|Which mountains are traditionally used as the border between Europe and Asia?|Urals|Alps|Himalayas|Atlas
Geography|What is the highest mountain in Africa?|Kilimanjaro|Mount Kenya|Table Mountain|Mount Meru
Geography|What is the highest mountain in South America?|Aconcagua|Cotopaxi|Huascarán|Chimborazo
Geography|What is the highest mountain in Japan?|Mount Fuji|Mount Aso|Mount Haku|Mount Tate
Geography|What is the second highest mountain in the world?|K2|Kangchenjunga|Lhotse|Annapurna
Geography|What is the longest river in Europe?|Volga|Danube|Rhine|Thames
Geography|What is the longest river in Canada?|Mackenzie|St. Lawrence|Fraser|Ottawa
Geography|Which river runs through Budapest, Vienna and Belgrade?|Danube|Rhine|Elbe|Volga
Geography|Which river runs through the Grand Canyon?|Colorado|Missouri|Snake|Columbia
Geography|Which river does Victoria Falls sit on?|Zambezi|Nile|Congo|Limpopo
Geography|Victoria Falls sits on the border of Zambia and which country?|Zimbabwe|Botswana|Kenya|Namibia
Geography|Which city sits on two continents?|Istanbul|Cairo|Moscow|Athens
Geography|What was Istanbul called before it was Istanbul?|Constantinople|Carthage|Alexandria|Troy
Geography|Which country's flag is a red circle on white?|Japan|South Korea|Bangladesh|China
Geography|Which country's flag is a white cross on red, and square?|Switzerland|Denmark|Norway|England
Geography|Which country's flag has a cedar tree on it?|Lebanon|Cyprus|Jordan|Syria
Geography|Which country's flag is not a rectangle or a square?|Nepal|Bhutan|Qatar|Lesotho
Geography|What colours are on the flag of Italy?|Green, white and red|Blue, white and red|Black, red and gold|Green, white and orange
Geography|What colours are on the flag of Ireland?|Green, white and orange|Green, white and red|Blue, white and red|Green and gold
Geography|What colours are on the flag of Germany?|Black, red and gold|Black, white and red|Red, white and blue|Black, yellow and green
Geography|How many stars are on the flag of the United States?|50|13|48|52
Geography|How many points are on the maple leaf on Canada's flag?|11|9|13|15
Geography|Which country has a dragon on its flag?|Bhutan|China|Mongolia|Laos
Geography|What is the largest country in Africa by area?|Algeria|Sudan|Libya|Egypt
Geography|What is the largest country in South America?|Brazil|Argentina|Peru|Colombia
Geography|What is the most populous city in the United States?|New York City|Los Angeles|Chicago|Houston
Geography|What is the smallest US state by area?|Rhode Island|Delaware|Connecticut|New Jersey
Geography|What is Canada's smallest province by area?|Prince Edward Island|Nova Scotia|New Brunswick|Newfoundland and Labrador
Geography|What is Canada's largest province by area?|Quebec|Ontario|British Columbia|Alberta
Geography|How many provinces does Canada have?|10|9|12|13
Geography|How many territories does Canada have?|3|2|4|5
Geography|Which Canadian provinces are landlocked?|Alberta and Saskatchewan|Alberta and Manitoba|Saskatchewan and Manitoba|Ontario and Alberta
Geography|Which Canadian province is officially bilingual?|New Brunswick|Quebec|Ontario|Manitoba
Geography|Which rock formation is Thunder Bay's best known landmark?|The Sleeping Giant|The Old Man|Percé Rock|The Hoodoos
Geography|Which Great Lake is Thunder Bay on?|Superior|Huron|Michigan|Erie
Geography|Which is the only Great Lake entirely inside the United States?|Michigan|Erie|Huron|Ontario
Geography|Which is the shallowest Great Lake?|Erie|Huron|Ontario|Michigan
Geography|Which waterfall near Thunder Bay is called the "Niagara of the North"?|Kakabeka Falls|Aguasabon Falls|High Falls|Silver Falls
Geography|Which bay has the highest tides in the world?|Bay of Fundy|Hudson Bay|Bay of Bengal|Georgian Bay
Geography|Which US state has the longest coastline?|Alaska|Florida|California|Hawaii
Geography|In which US state is Mount Rushmore?|South Dakota|North Dakota|Wyoming|Montana
Geography|In which US state is most of Yellowstone National Park?|Wyoming|Montana|Idaho|Colorado
Geography|What is the only US state whose name is one syllable?|Maine|Texas|Utah|Ohio
Geography|What is the ring of volcanoes around the Pacific called?|The Ring of Fire|The Lava Belt|The Hot Rim|The Magma Circle
Geography|What do you call a group of islands?|Archipelago|Peninsula|Isthmus|Atoll
Geography|What do you call land surrounded by water on three sides?|Peninsula|Island|Isthmus|Delta
Geography|What do you call a narrow strip of land joining two larger ones?|Isthmus|Strait|Fjord|Cape
Geography|What do you call a ring-shaped coral island?|Atoll|Delta|Lagoon|Cay
Geography|What is a person who makes maps called?|Cartographer|Geologist|Surveyor|Topologist
Geography|What do you call a deep sea inlet carved by a glacier?|Fjord|Lagoon|Delta|Estuary
Geography|Which country holds most of the Amazon rainforest?|Brazil|Peru|Colombia|Venezuela
Geography|Which country is home to the volcano Krakatoa?|Indonesia|Iceland|Italy|Philippines
Geography|Which is the world's northernmost national capital?|Reykjavik|Oslo|Helsinki|Ottawa
Geography|Which is the world's southernmost national capital?|Wellington|Canberra|Buenos Aires|Montevideo
Geography|Which is the highest capital city of these?|Quito|Bern|Kathmandu|Mexico City
Geography|Which country is both in Europe and Asia and has Ankara as its capital?|Turkey|Greece|Georgia|Cyprus
Geography|Which Scandinavian country has a border with Russia?|Norway|Sweden|Denmark|None of them
Geography|Which of these countries is in the Southern Hemisphere?|Uruguay|Morocco|Portugal|Mexico
Geography|Which of these countries is not in Africa?|Yemen|Djibouti|Tunisia|Eritrea
Geography|Which of these countries has no coast?|Hungary|Croatia|Albania|Bulgaria
Geography|Which of these is an island country?|Madagascar|Mozambique|Panama|Oman
Geography|Which of these cities is furthest north?|Edmonton|Toronto|New York|Chicago
Geography|What is the name of the sea that is really the world's largest lake?|Caspian Sea|Black Sea|Dead Sea|Aral Sea
Geography|What is the world's largest coral reef system?|Great Barrier Reef|Red Sea Reef|Mesoamerican Reef|Florida Reef
Geography|What is the largest country in Central America by area?|Nicaragua|Honduras|Guatemala|Panama
Geography|Which country was split by the 38th parallel?|Korea|Vietnam|Germany|Cyprus
Geography|Which city is called the City of Light?|Paris|Rome|Vienna|Prague
Geography|Which city is called the Eternal City?|Rome|Athens|Cairo|Jerusalem
Geography|Which city is called the Windy City?|Chicago|Boston|Wellington|Calgary
Geography|Which city is nicknamed Sin City?|Las Vegas|Miami|Atlantic City|Los Angeles
Geography|Which city is known for its canals and gondolas?|Venice|Bruges|Amsterdam|Copenhagen
`;
