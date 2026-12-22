export default [
{ id: 'team', cat: 'Sports', q: 'Which city or place are the {k} from?', rows: `
Maple Leafs (NHL)=Toronto;Canadiens (NHL)=Montreal;Oilers (NHL)=Edmonton;Flames (NHL)=Calgary;Canucks (NHL)=Vancouver;Senators (NHL)=Ottawa;Jets (NHL)=Winnipeg;Bruins (NHL)=Boston;Red Wings (NHL)=Detroit;Blackhawks (NHL)=Chicago;Penguins (NHL)=Pittsburgh;Flyers (NHL)=Philadelphia;Capitals (NHL)=Washington;Predators (NHL)=Nashville;Kraken (NHL)=Seattle;Golden Knights (NHL)=Vegas;Sharks (NHL)=San Jose;Blue Jackets (NHL)=Columbus;Sabres (NHL)=Buffalo;Ducks (NHL)=Anaheim;Avalanche (NHL)=Colorado;Wild (NHL)=Minnesota;Hurricanes (NHL)=Carolina;Lightning (NHL)=Tampa Bay;Blues (NHL)=St. Louis
Raptors (NBA)=Toronto;Lakers (NBA)=Los Angeles;Celtics (NBA)=Boston;Bulls (NBA)=Chicago;Heat (NBA)=Miami;Spurs (NBA)=San Antonio;Pistons (NBA)=Detroit;Rockets (NBA)=Houston;Bucks (NBA)=Milwaukee;Suns (NBA)=Phoenix;Trail Blazers (NBA)=Portland;Mavericks (NBA)=Dallas;Nuggets (NBA)=Denver;Cavaliers (NBA)=Cleveland;Grizzlies (NBA)=Memphis;Thunder (NBA)=Oklahoma City;Pelicans (NBA)=New Orleans;Hawks (NBA)=Atlanta;Magic (NBA)=Orlando;Hornets (NBA)=Charlotte;76ers (NBA)=Philadelphia;Knicks (NBA)=New York;Jazz (NBA)=Utah;Kings (NBA)=Sacramento;Pacers (NBA)=Indiana
Yankees (MLB)=New York;Red Sox (MLB)=Boston;Cubs (MLB)=Chicago;Dodgers (MLB)=Los Angeles;Giants (MLB)=San Francisco;Cardinals (MLB)=St. Louis;Tigers (MLB)=Detroit;Astros (MLB)=Houston;Braves (MLB)=Atlanta;Phillies (MLB)=Philadelphia;Orioles (MLB)=Baltimore;Mariners (MLB)=Seattle;Padres (MLB)=San Diego;Brewers (MLB)=Milwaukee;Reds (MLB)=Cincinnati;Pirates (MLB)=Pittsburgh;Royals (MLB)=Kansas City;Rockies (MLB)=Colorado;Marlins (MLB)=Miami;Guardians (MLB)=Cleveland;Twins (MLB)=Minnesota;Rays (MLB)=Tampa Bay;Diamondbacks (MLB)=Arizona;Rangers (MLB)=Texas
Packers (NFL)=Green Bay;Cowboys (NFL)=Dallas;Steelers (NFL)=Pittsburgh;Patriots (NFL)=New England;Bears (NFL)=Chicago;Dolphins (NFL)=Miami;Broncos (NFL)=Denver;Seahawks (NFL)=Seattle;Saints (NFL)=New Orleans;Eagles (NFL)=Philadelphia;Vikings (NFL)=Minnesota;Chiefs (NFL)=Kansas City;Ravens (NFL)=Baltimore;Colts (NFL)=Indianapolis;Lions (NFL)=Detroit;Bills (NFL)=Buffalo;49ers (NFL)=San Francisco;Bengals (NFL)=Cincinnati;Browns (NFL)=Cleveland;Falcons (NFL)=Atlanta;Texans (NFL)=Houston;Buccaneers (NFL)=Tampa Bay;Jaguars (NFL)=Jacksonville;Titans (NFL)=Tennessee
Argonauts (CFL)=Toronto;Tiger-Cats (CFL)=Hamilton;Roughriders (CFL)=Saskatchewan;Blue Bombers (CFL)=Winnipeg;Stampeders (CFL)=Calgary;Elks (CFL)=Edmonton;Alouettes (CFL)=Montreal;Lions (CFL)=British Columbia;Redblacks (CFL)=Ottawa` },
{ id: 'athlete', cat: 'Sports', never: ['Figure skating', 'Ice dancing', 'Cycling', 'Speed skating and cycling'], q: 'What sport is linked with {k}?', rows: `
Muhammad Ali=Boxing;Usain Bolt=Sprinting;Serena Williams=Tennis;Tiger Woods=Golf;Michael Jordan=Basketball;Pelé=Soccer;Babe Ruth=Baseball;Bobby Orr=Hockey;Tom Brady=American football;Michael Phelps=Swimming;Simone Biles=Gymnastics;Tony Hawk=Skateboarding;Lewis Hamilton=Formula 1 racing;Lance Armstrong=Cycling;Roger Federer=Tennis;Lionel Messi=Soccer;Sidney Crosby=Hockey;LeBron James=Basketball;Mike Tyson=Boxing;Jack Nicklaus=Golf;Shaun White=Snowboarding;Dale Earnhardt=NASCAR racing;Hank Aaron=Baseball;Donovan Bailey=Sprinting;Tessa Virtue and Scott Moir=Ice dancing;Gordie Howe=Hockey;Bianca Andreescu=Tennis;Christine Sinclair=Soccer;Penny Oleksiak=Swimming;Steve Nash=Basketball;Kelly Slater=Surfing;Garry Kasparov=Chess;Conor McGregor=Mixed martial arts;Georges St-Pierre=Mixed martial arts;Jacques Villeneuve=Formula 1 racing;Connor McDavid=Hockey;Shohei Ohtani=Baseball;Cristiano Ronaldo=Soccer;Billie Jean King=Tennis;Nadia Comăneci=Gymnastics;Don Bradman=Cricket;Phil "The Power" Taylor=Darts;Jonah Lomu=Rugby;Hulk Hogan=Pro wrestling;Kobe Bryant=Basketball;Arnold Palmer=Golf;Joe Montana=American football;Lindsey Vonn=Alpine skiing;Clara Hughes=Speed skating and cycling;Hayley Wickenheiser=Hockey;Kurt Browning=Figure skating;Elvis Stojko=Figure skating;Brooke Henderson=Golf;Milos Raonic=Tennis;Ferguson Jenkins=Baseball;Kevin Martin and Jennifer Jones=Curling;Alphonso Davies=Soccer;Andre De Grasse=Sprinting;Eddy Merckx=Cycling;Sachin Tendulkar=Cricket;Efren Reyes=Pool;Ronnie O'Sullivan=Snooker;Earl Anderson=Bowling;Floyd Mayweather Jr.=Boxing;Rafael Nadal=Tennis;Michael Schumacher=Formula 1 racing;Jackie Robinson=Baseball;Mario Lemieux=Hockey;Diego Maradona=Soccer;Shaquille O'Neal=Basketball` },
{ id: 'term', cat: 'Sports', never: ['Canadian football', 'Badminton'], q: 'Which sport uses the term "{k}"?', rows: `
love=Tennis;birdie=Golf;home run=Baseball;icing=Hockey;scrum=Rugby;touchdown=American football;hat trick of wickets=Cricket;checkmate=Chess;hammer, or last rock=Curling;half-pipe=Snowboarding;knockout=Boxing;spare=Bowling;penalty shootout after extra time=Soccer;butterfly stroke=Swimming;spike and dig=Volleyball;triple axel=Figure skating;pole position=Motor racing;triple 20=Darts;eight ball in the corner pocket=Pool;coxswain=Rowing;épée=Fencing;pommel horse=Gymnastics;peloton=Cycling;power play and blue line=Hockey;bull's-eye and quiver=Archery;bunker=Golf;alley-oop=Basketball;bunt=Baseball;steeplechase=Track and field;clean and jerk=Weightlifting;kickflip=Skateboarding;hang ten=Surfing;googly=Cricket;try and conversion=Rugby;third-down punt, or rouge=Canadian football;telemark=Skiing;tatami and ippon=Judo;spinnaker=Sailing;belay=Rock climbing;dressage=Horse riding` },
{ id: 'olyhost', cat: 'Sports', q: 'Which city hosted the {k} Olympics?', rows: `
1896 Summer=Athens;1908 Summer=London;1924 Summer=Paris;1932 Summer=Los Angeles;1936 Summer=Berlin;1948 Summer=London;1952 Summer=Helsinki;1956 Summer=Melbourne;1960 Summer=Rome;1964 Summer=Tokyo;1968 Summer=Mexico City;1972 Summer=Munich;1976 Summer=Montreal;1980 Summer=Moscow;1984 Summer=Los Angeles;1988 Summer=Seoul;1992 Summer=Barcelona;1996 Summer=Atlanta;2000 Summer=Sydney;2004 Summer=Athens;2008 Summer=Beijing;2012 Summer=London;2016 Summer=Rio de Janeiro;2024 Summer=Paris
1924 Winter=Chamonix;1980 Winter=Lake Placid;1984 Winter=Sarajevo;1992 Winter=Albertville;1994 Winter=Lillehammer;1998 Winter=Nagano;2002 Winter=Salt Lake City;2006 Winter=Turin;2010 Winter=Vancouver;2014 Winter=Sochi;2018 Winter=Pyeongchang;2022 Winter=Beijing;1976 Winter=Innsbruck;1972 Winter=Sapporo;1968 Winter=Grenoble` },
{ id: 'players', cat: 'Sports', num: 1, q: 'How many {k}?', rows: `
players are on the field per side in Canadian football=12;players are on the field per side in American football=11;players are on the field per side in baseball=9;players are on court per side in indoor volleyball=6;players are on the sand per side in beach volleyball=2;players are on the field per side in rugby union=15;players are on the field per side in cricket=11;players are on a curling team=4;stones does each curling team throw in an end=8;players per side are in the water in water polo=7;minutes are in an NBA quarter=12;minutes are in an NHL period=20;minutes are in a regular soccer match=90;downs does a CFL team get to make ten yards=3;downs does an NFL team get to make ten yards=4;yards long is an NFL field between the goal lines=100;yards long is a CFL field between the goal lines=110;outs end a half-inning in baseball=3;balls make a walk in baseball=4;strikes make an out in baseball=3;frames are in a game of ten-pin bowling=10;events are in a decathlon=10;events are in a heptathlon=7;sports are in a triathlon=3;points is a safety worth in American football=2;points is a try worth in rugby union=5;points is a free throw worth in basketball=1;feet high is a basketball hoop=10;feet are between bases in Major League Baseball=90;wins take a best-of-seven series=4;red balls start a frame of snooker=15;object balls are used in a game of nine-ball=9;players are on a relay team in the 4 × 100 metres=4;laps of a standard track make 1,500 metres, rounded down,=3;kilometres are in a half marathon, rounded,=21;stitches are on a Major League baseball=108` },
{ id: 'dish', cat: 'Food', q: 'Which country does this food come from: {k}?', rows: `
tacos=Mexico;a pizza Margherita=Italy;gazpacho=Spain;moussaka=Greece;goulash=Hungary;pierogi=Poland;haggis=United Kingdom (Scotland);bratwurst=Germany;fondue=Switzerland;ratatouille=France;waffles with pearl sugar from Liège=Belgium;Wiener schnitzel=Austria;pastel de nata=Portugal;smørrebrød=Denmark;lutefisk=Norway;colcannon=Ireland;tzatziki=Greece;tiramisu=Italy;churros=Spain;quiche Lorraine=France;black forest cake=Germany;stroopwafel=Netherlands;bouillabaisse=France;risotto=Italy;beef stroganoff=Russia;chimney cake, or kürtőskalács=Hungary;bangers and mash=United Kingdom;coq au vin=France;spanakopita=Greece;sauerbraten=Germany;panettone=Italy;karjalanpiirakka, a rye pasty=Finland;raclette=Switzerland
pad Thai=Thailand;ramen as we know it=Japan;bibimbap=Korea;dim sum=China;butter chicken=India;bánh mì=Vietnam;nasi goreng=Indonesia;chicken adobo=Philippines;laksa=Malaysia;tempura=Japan;Peking duck=China;tom yum soup=Thailand;bulgogi=Korea;vindaloo as served in Goa=India;okonomiyaki=Japan;mapo tofu=China;lechon and halo-halo=Philippines;rendang=Indonesia;momo dumplings=Nepal;teriyaki=Japan;green curry=Thailand;amok trey, a fish curry,=Cambodia;hoppers and kottu=Sri Lanka
feijoada=Brazil;ceviche as a national dish=Peru;chimichurri steak=Argentina;jerk chicken=Jamaica;arepas, along with Colombia,=Venezuela;pupusas=El Salvador;mole poblano=Mexico;jollof rice, in a famous rivalry with Ghana,=Nigeria;tagine=Morocco;injera with stews=Ethiopia;bobotie=South Africa;bunny chow=South Africa;peri-peri chicken, with roots also in Portugal,=Mozambique;koshari=Egypt;pão de queijo=Brazil;ropa vieja=Cuba;ackee and saltfish=Jamaica;lamingtons=Australia;hangi=New Zealand;gumbo=United States;tourtière=Canada;döner kebab=Turkey;Turkish delight=Turkey;kibbeh and tabbouleh=Lebanon;poke, the Hawaiian fish bowl,=United States;Key lime pie=United States` },
{ id: 'cheese', cat: 'Food', q: 'Which country does {k} cheese come from?', rows: `
Brie=France;Gouda=Netherlands;Parmesan=Italy;Feta=Greece;Cheddar=United Kingdom;Emmental=Switzerland;Manchego=Spain;Roquefort=France;Stilton=United Kingdom;Gorgonzola=Italy;Camembert=France;Edam=Netherlands;Gruyère=Switzerland;Halloumi=Cyprus;Ricotta=Italy;Havarti=Denmark;Monterey Jack=United States;Oka=Canada;Jarlsberg=Norway;Paneer=India;Mascarpone=Italy;Wensleydale=United Kingdom;Provolone=Italy;Pecorino Romano=Italy` },
{ id: 'mainof', cat: 'Food', never: ['Corn', 'Cornmeal', 'Sugar', 'Sugar cane', 'Vegetables', 'Cream', 'Milk', 'Animal collagen'], q: 'What is the main ingredient of {k}?', rows: `
tahini=Sesame seeds;baba ganoush=Eggplant;gnocchi=Potato;risotto=Rice;polenta=Cornmeal;tempeh=Soybeans;coleslaw=Cabbage;hash browns=Potato;borscht=Beets;pesto alla genovese=Basil;ratatouille=Vegetables;black pudding=Blood;foie gras=Duck or goose liver;caviar=Fish eggs;calamari=Squid;escargot=Snails;tapenade=Olives;aioli, besides oil,=Garlic;meringue=Egg whites;custard=Milk and eggs;molasses, as its source,=Sugar cane;cornbread=Cornmeal;grits=Corn;couscous=Semolina wheat;soba noodles=Buckwheat;sake, the drink,=Rice;cider=Apples;wine=Grapes;mead=Honey;paneer=Milk;tzatziki=Yogurt;mashed "neeps"=Turnip;onigiri=Rice;miso soup's paste=Soybeans;dal=Lentils;hominy=Corn;caramel=Sugar;peanut brittle, besides peanuts,=Sugar;gelatin=Animal collagen;ghee=Butter;seitan=Wheat gluten;nori=Seaweed;ketchup=Tomatoes;crème brûlée=Cream;pumpernickel bread=Rye;wasabi served in most restaurants=Horseradish;latkes=Potato;mincemeat pie today=Dried fruit;unagi=Eel;tartar steak=Raw beef` },
{ id: 'cocktail', cat: 'Food', never: ['Whiskey', 'Bourbon', 'Irish whiskey', 'Scotch', 'Pisco'], q: 'Which spirit is the base of {a} {k}?', rows: `
mojito=Rum;margarita=Tequila;classic martini=Gin;Moscow mule=Vodka;Manhattan=Whiskey;daiquiri=Rum;Old Fashioned=Whiskey;cosmopolitan=Vodka;Tom Collins=Gin;piña colada=Rum;whiskey sour=Whiskey;Negroni=Gin;mai tai=Rum;screwdriver=Vodka;Bloody Mary=Vodka;tequila sunrise=Tequila;mint julep=Bourbon;sidecar=Brandy;caipirinha=Cachaça;White Russian=Vodka;Dark 'n' Stormy=Rum;gimlet=Gin;Paloma=Tequila;espresso martini=Vodka;Irish coffee=Irish whiskey;pisco sour=Pisco;Singapore sling=Gin;Cuba libre=Rum;Rusty Nail=Scotch;Caesar=Vodka` },
{ id: 'cook', cat: 'Food', q: 'In the kitchen, what does "{k}" mean?', rows: `
sauté=Fry quickly in a little fat;julienne=Cut into thin sticks;al dente=Cooked but still firm;braise=Brown, then cook slowly in liquid;blanch=Boil briefly, then cool fast;poach=Cook gently in hot liquid;knead=Work dough with your hands;whisk=Beat air in with a wire tool;marinate=Soak in a flavoured liquid;baste=Spoon juices over food as it cooks;dice=Cut into small cubes;zest=Grate the outer peel of citrus;simmer=Cook just below a boil;deglaze=Loosen browned bits with liquid;fold=Mix gently to keep the air in;flambé=Set alight with alcohol;proof=Let dough rise;sear=Brown quickly on high heat;score=Make shallow cuts on the surface;reduce=Boil down to thicken;cream butter and sugar=Beat together until fluffy;caramelize=Cook until the sugars brown;season=Add salt and flavour;grate=Shred on a rough surface;devein, for shrimp,=Remove the dark line on the back` },
{ id: 'pasta', cat: 'Food', q: 'Which pasta is shaped like {k}?', rows: `
little bow ties or butterflies=Farfalle;little ears=Orecchiette;grains of rice=Orzo;corkscrews or spirals=Fusilli;shells=Conchiglie;long flat ribbons=Fettuccine;tubes cut on an angle, like quill pens=Penne;thin angel hair=Capellini;big ridged tubes=Rigatoni;little stuffed rings=Tortellini;stuffed square pillows=Ravioli;wide flat sheets=Lasagne;little tongues, a flattened spaghetti=Linguine;wagon wheels=Rotelle;elbows=Macaroni` },
];
export const HAND = `
Sports|Which hockey player is called "The Great One"?|Wayne Gretzky|Mario Lemieux|Gordie Howe|Bobby Orr
Sports|Which hockey player is called "Mr. Hockey"?|Gordie Howe|Wayne Gretzky|Bobby Hull|Maurice Richard
Sports|Who was nicknamed "The Rocket" in hockey?|Maurice Richard|Pavel Datsyuk|Guy Lafleur|Jean Béliveau
Sports|Who scored the winning goal for Canada in the 1972 Summit Series?|Paul Henderson|Phil Esposito|Bobby Clarke|Yvan Cournoyer
Sports|Who scored Canada's golden goal at the 2010 Olympics?|Sidney Crosby|Jarome Iginla|Jonathan Toews|Ryan Getzlaf
Sports|Which four brothers from Thunder Bay all played in the NHL?|The Staals|The Sutters|The Hextalls|The Espositos
Sports|Which sport did James Naismith invent?|Basketball|Volleyball|Lacrosse|Curling
Sports|What did Naismith first use as a basketball hoop?|A peach basket|A barrel|A bucket|A bicycle wheel
Sports|What is the tennis tournament played on grass in London?|Wimbledon|US Open|French Open|Queen's Slam
Sports|What surface is the French Open played on?|Clay|Grass|Hard court|Carpet
Sports|What is a serve nobody touches called in tennis?|Ace|Love|Let|Fault
Sports|What is it called when all four major tennis titles are won in one year?|Grand Slam|Hat trick|Triple Crown|Clean sweep
Sports|What colour jacket does the Masters golf champion get?|Green|Blue|Red|Yellow
Sports|What is two under par on a hole called?|Eagle|Birdie|Bogey|Albatross
Sports|What is three under par on a hole called?|Albatross|Eagle|Condor|Birdie
Sports|What do golfers shout to warn others of a ball?|Fore!|Heads!|Duck!|Clear!
Sports|What colour jersey does the leader of the Tour de France wear?|Yellow|Green|Pink|Polka dot
Sports|What flag ends a motor race?|Chequered|Green|Red|Yellow
Sports|What flag starts a NASCAR race?|Green|Chequered|White|Blue
Sports|Which race is 500 miles long and held on Memorial Day weekend?|Indianapolis 500|Daytona 500|Le Mans|Talladega 500
Sports|What do Indy 500 winners traditionally drink?|Milk|Champagne|Orange juice|Beer
Sports|How long does the Le Mans endurance race last?|24 hours|12 hours|6 hours|48 hours
Sports|What are the three races of the US horse racing Triple Crown?|Kentucky Derby, Preakness, Belmont|Derby, Ascot, Grand National|Kentucky, Florida, Santa Anita|Belmont, Breeders' Cup, Pegasus
Sports|Which horse won the 1973 Triple Crown in record time?|Secretariat|Seabiscuit|Man o' War|Northern Dancer
Sports|What is a perfect score of old in Olympic gymnastics, first earned by Nadia Comăneci?|10|100|9.9|20
Sports|Which country are the All Blacks rugby team from?|New Zealand|Australia|South Africa|England
Sports|What dance do the All Blacks do before a match?|Haka|Hula|Sirtaki|Samba
Sports|Which country invented cricket?|England|India|Australia|South Africa
Sports|What wood is a cricket bat traditionally made from?|Willow|Oak|Ash|Maple
Sports|What are the wooden posts in cricket called?|Stumps|Bases|Goals|Pins
Sports|What colour card sends a soccer player off?|Red|Yellow|Blue|Black
Sports|What colour card is a warning in soccer?|Yellow|Red|Green|White
Sports|Which country won the first men's World Cup, in 1930?|Uruguay|Brazil|Argentina|Italy
Sports|Which country won the men's World Cup in 2022?|Argentina|France|Brazil|Croatia
Sports|Which player used the "Hand of God" in 1986?|Diego Maradona|Pelé|Zinedine Zidane|Johan Cruyff
Sports|Which player can use their hands in soccer during play?|The goalkeeper|The captain|The striker|Nobody
Sports|What is a kick from 11 metres with only the keeper to beat?|Penalty kick|Corner kick|Free kick|Goal kick
Sports|Which country is the soccer club Real Madrid from?|Spain|Portugal|Italy|Mexico
Sports|What is a home run with a runner on every base called?|Grand slam|Triple play|Home stand|Perfect game
Sports|What is it called when a pitcher lets nobody reach base all game?|Perfect game|No-hitter|Shutout|Clean sheet
Sports|Which player's World Series homer won the Blue Jays the title in 1993?|Joe Carter|Roberto Alomar|Paul Molitor|John Olerud
Sports|In what years did the Blue Jays win back-to-back World Series?|1992 and 1993|1985 and 1986|1989 and 1990|2015 and 2016
Sports|Which Canadian team won the NBA championship in 2019?|Toronto Raptors|Vancouver Grizzlies|Montreal Royals|Ottawa Hoops
Sports|Whose bouncing buzzer beater sent the Raptors past Philadelphia in 2019?|Kawhi Leonard|Kyle Lowry|Fred VanVleet|Pascal Siakam
Sports|What was the Montreal baseball team that moved to Washington called?|Expos|Royals|Alouettes|Maroons
Sports|What was the Rogers Centre in Toronto first called?|SkyDome|Air Canada Centre|Exhibition Stadium|Maple Leaf Gardens
Sports|Which team has won the most World Series?|New York Yankees|Boston Red Sox|St. Louis Cardinals|Los Angeles Dodgers
Sports|Where is the Hockey Hall of Fame?|Toronto|Montreal|Kingston|Ottawa
Sports|Where is the Baseball Hall of Fame?|Cooperstown|Boston|Chicago|St. Louis
Sports|What is the trophy for the Super Bowl winner called?|Vince Lombardi Trophy|Stanley Cup|Larry O'Brien Trophy|Heisman Trophy
Sports|What is the trophy for the NBA champion called?|Larry O'Brien Trophy|Vince Lombardi Trophy|Heisman Trophy|Naismith Cup
Sports|What NHL trophy goes to the league's most valuable player?|Hart Trophy|Vezina Trophy|Calder Trophy|Norris Trophy
Sports|What NHL trophy goes to the best goalie?|Vezina Trophy|Hart Trophy|Norris Trophy|Lady Byng
Sports|What NHL trophy goes to the best defenceman?|Norris Trophy|Hart Trophy|Selke Trophy|Calder Trophy
Sports|What NHL trophy goes to the rookie of the year?|Calder Trophy|Norris Trophy|Vezina Trophy|Art Ross Trophy
Sports|What NHL trophy goes to the regular season points leader?|Art Ross Trophy|Hart Trophy|Conn Smythe Trophy|Calder Trophy
Sports|What NHL trophy goes to the playoff MVP?|Conn Smythe Trophy|Hart Trophy|Art Ross Trophy|Vezina Trophy
Sports|What do fans throw on the ice in Detroit for luck?|Octopus|Rats|Hats|Fish heads
Sports|What do fans throw on the ice after a hat trick?|Hats|Octopus|Flowers|Pucks
Sports|What is a hockey puck made of?|Rubber|Wood|Leather|Plastic
Sports|Why are game pucks kept frozen?|So they bounce less|To make them lighter|For good luck|To stay black
Sports|What is the machine that cleans the ice named after its inventor?|Zamboni|Bombardier|Olympia|Gretzky
Sports|How many minutes is a minor penalty in hockey?|2|5|4|10
Sports|How many minutes is a major penalty in hockey?|5|2|4|10
Sports|What do curlers do to make a stone travel farther?|Sweep the ice|Blow on it|Shout at it|Warm the stone
Sports|What are curling stones made of?|Granite|Marble|Concrete|Iron
Sports|What is the captain of a curling team called?|Skip|Lead|Sweep|Second
Sports|What is a curling tournament called?|Bonspiel|Regatta|Meet|Derby
Sports|What is the Canadian men's curling championship called?|The Brier|The Scotties|The Grey Cup|The Memorial Cup
Sports|What is a boat race or series of them called?|Regatta|Bonspiel|Rally|Derby
Sports|What is rowing with one oar per person called?|Sweep rowing|Sculling|Feathering|Punting
Sports|Which swimming stroke is the fastest?|Front crawl|Butterfly|Backstroke|Breaststroke
Sports|Which stroke do swimmers do on their back?|Backstroke|Butterfly|Crawl|Medley
Sports|What was the only event at the very first ancient Olympics, by tradition?|A sprint|Wrestling|A marathon|Chariot racing
Sports|What do Olympic winners stand on?|A podium|A throne|A pedestal bed|A platform truck
Sports|What colour medal is for second place?|Silver|Bronze|Gold|Platinum
Sports|Which country always enters first at the Olympic opening ceremony?|Greece|The host|France|Afghanistan
Sports|What does "karate" mean in Japanese?|Empty hand|Strong fist|Way of peace|Fast foot
Sports|Which martial art is known for high kicks and comes from Korea?|Taekwondo|Judo|Aikido|Kung fu
Sports|Which Japanese sport has giant wrestlers pushing each other from a ring?|Sumo|Judo|Kendo|Karate
Sports|Which martial art uses bamboo swords?|Kendo|Judo|Sumo|Aikido
Sports|What are the two corners in boxing usually called?|Red and blue|Black and white|Home and away|East and west
Sports|How long is a round in men's professional boxing?|3 minutes|2 minutes|5 minutes|4 minutes
Sports|Who fought George Foreman in the "Rumble in the Jungle"?|Muhammad Ali|Joe Frazier|Sonny Liston|Ken Norton
Sports|Which boxer bit Evander Holyfield's ear?|Mike Tyson|Lennox Lewis|Riddick Bowe|George Foreman
Sports|What was Cassius Clay's later name?|Muhammad Ali|Kareem Abdul-Jabbar|Malcolm X|Sugar Ray
Sports|What is the highest possible break in snooker, without a free ball?|147|100|155|180
Sports|What is the highest score with three darts?|180|150|170|301
Sports|What colour is the 1-ball in pool?|Yellow|Blue|Red|Green
Sports|What colour is the 8-ball?|Black|Red|White|Purple
Sports|Which runner carried a prosthetic leg across half of Canada in 1980?|Terry Fox|Rick Hansen|Steve Fonyo|Donovan Bailey
Sports|Which Canadian wheeled around the world on his "Man in Motion" tour?|Rick Hansen|Terry Fox|Chantal Petitclerc|Steve Fonyo
Sports|Which Canadian sprinter won the 100 metres at the 1996 Olympics?|Donovan Bailey|Ben Johnson|Bruny Surin|Andre De Grasse
Sports|Which Canadian sprinter lost his 1988 gold medal for doping?|Ben Johnson|Donovan Bailey|Bruny Surin|Percy Williams
Sports|What is it called when you walk a rope strung low between trees?|Slacklining|Bouldering|Parkour|Ziplining
Sports|What is climbing low rocks without a rope called?|Bouldering|Abseiling|Belaying|Free diving
Sports|What is jumping off a bridge on a stretchy cord called?|Bungee jumping|Base jumping|Skydiving|Abseiling
Sports|Which winter sport mixes cross-country skiing and rifle shooting?|Biathlon|Nordic combined|Triathlon|Skeleton
Sports|Which sliding sport is done head first?|Skeleton|Luge|Bobsled|Toboggan
Sports|Which sliding sport is done feet first on your back?|Luge|Skeleton|Bobsled|Snow tubing
Sports|Which Caribbean island's bobsled team inspired "Cool Runnings"?|Jamaica|Barbados|Cuba|Trinidad
Sports|Thunder Bay hosted the 1995 world championships in which sport?|Nordic skiing|Curling|Hockey|Figure skating
Food|Which nut is in pralines from New Orleans?|Pecan|Walnut|Cashew|Pistachio
Food|Which nut is in Nutella?|Hazelnut|Almond|Peanut|Cashew
Food|What is a peanut, strictly speaking?|A legume|A nut|A seed pod of a tree|A root
Food|Which fruit is a banana, strictly speaking?|A berry|A citrus|A stone fruit|A pome
Food|Which of these is a fruit to a botanist?|Cucumber|Carrot|Celery|Potato
Food|What fruit is known in Britain as an aubergine?|Eggplant|Zucchini|Avocado|Pepper
Food|What do the British call a zucchini?|Courgette|Aubergine|Marrow bean|Swede
Food|What do the British call french fries?|Chips|Crisps|Wedges|Fingers
Food|What do the British call potato chips?|Crisps|Chips|Crackers|Biscuits
Food|What do the British call a cookie?|Biscuit|Scone|Cracker|Crumpet
Food|What is rocket in a British salad?|Arugula|Spinach|Kale|Radish
Food|What is another name for cilantro?|Coriander|Parsley|Chervil|Basil
Food|What is another name for garbanzo beans?|Chickpeas|Kidney beans|Lentils|Black beans
Food|What is capsicum better known as in Canada?|Bell pepper|Black pepper|Cucumber|Chili powder
Food|What are prawns closest to?|Shrimp|Lobster|Clams|Squid
Food|What is the most eaten type of banana sold in stores?|Cavendish|Plantain|Red Dacca|Lady Finger
Food|Which fruit has varieties called Granny Smith and McIntosh?|Apple|Pear|Plum|Cherry
Food|Which apple variety was discovered in Ontario?|McIntosh|Granny Smith|Fuji|Gala
Food|Which fruit has varieties called Bartlett and Bosc?|Pear|Apple|Grape|Peach
Food|Which vegetable has varieties called Russet and Yukon Gold?|Potato|Carrot|Onion|Squash
Food|Which vegetable makes you cry when you cut it?|Onion|Leek|Radish|Carrot
Food|What colour were most of the earliest farmed carrots?|Purple and yellow|Orange|Bright green|Blue
Food|What is dried to make a sultana?|Grape|Plum|Fig|Apricot
Food|What is a pickle before it is pickled, usually?|Cucumber|Zucchini|Pepper|Celery
Food|What is a dried and smoked jalapeño called?|Chipotle|Ancho|Cayenne|Paprika
Food|What scale measures chili heat?|Scoville|Richter|Beaufort|Mohs
Food|What drink helps cool chili heat best of these?|Milk|Water|Pop|Beer
Food|Which spice gives curry powder its yellow colour?|Turmeric|Cumin|Paprika|Cinnamon
Food|Which spice comes from tree bark?|Cinnamon|Nutmeg|Cloves|Ginger
Food|Which spice is a dried flower bud?|Clove|Cardamom|Pepper|Mustard
Food|What are the usual seeds on a bagel or burger bun?|Sesame|Pumpkin|Chia|Flax
Food|What flavour is licorice closest to?|Anise|Mint|Vanilla|Lemon
Food|What does "umami" describe?|A savoury taste|A sour taste|A spicy taste|A bitter taste
Food|What are the five basic tastes?|Sweet, sour, salty, bitter, umami|Sweet, spicy, sour, salty, hot|Mild, medium, hot, sour, sweet|Fruity, nutty, meaty, fishy, sweet
Food|What gives root beer its traditional flavour?|Sassafras|Beets|Carrots|Ginseng
Food|What gives tonic water its bitter taste?|Quinine|Caffeine|Hops|Citric acid
Food|What gives beer its bitter taste?|Hops|Barley|Yeast|Malt
Food|What are the four traditional ingredients of beer?|Water, malt, hops and yeast|Water, sugar, corn and salt|Grapes, yeast, sugar and water|Rice, hops, salt and water
Food|What is beer made from grain sprouted in water called at that stage?|Malt|Mash|Must|Mead
Food|Which wine is made only in a region of France by law?|Champagne|Prosecco|Cava|Riesling
Food|What makes red wine red?|Grape skins|Food colouring|Barrels|Beets
Food|Which wine is Ontario's Niagara region famous for?|Icewine|Port|Sherry|Champagne
Food|What is whisky aged in?|Oak barrels|Clay jars|Steel tanks|Glass bottles
Food|What is tequila made from?|Blue agave|Cactus fruit|Corn|Sugar cane
Food|What is rum made from?|Sugar cane|Potatoes|Grapes|Barley
Food|What is traditional vodka often made from?|Grain or potatoes|Apples|Rice|Agave
Food|What does "decaf" coffee have less of?|Caffeine|Sugar|Milk|Water
Food|Which coffee is espresso with steamed milk and lots of foam?|Cappuccino|Americano|Macchiato|Ristretto
Food|What is espresso with hot water added called?|Americano|Latte|Mocha|Cortado
Food|What is added to a latte to make a mocha?|Chocolate|Caramel|Cinnamon|Vanilla
Food|What do you call half coffee, two sugars and two creams at a Canadian counter?|Double-double|Two-by-two only|Large regular|Triple-triple
Food|Which plant do black, green and white tea all come from?|The same tea plant|Three different plants|Mint|Coffee
Food|What flavours Earl Grey tea?|Bergamot|Lemon|Jasmine|Vanilla
Food|What country drinks the most tea per person, by most counts?|Turkey|United Kingdom|China|India
Food|Which country grows the most coffee?|Brazil|Colombia|Ethiopia|Vietnam
Food|Which two countries grow the most cocoa?|Ivory Coast and Ghana|Brazil and Peru|Mexico and Ecuador|India and Kenya
Food|What bean is chocolate made from?|Cacao|Coffee|Vanilla|Kidney
Food|What is in white chocolate instead of cocoa solids?|Cocoa butter only|White beans|Milk powder alone|Coconut
Food|Which Canadian province makes most of the world's maple syrup?|Quebec|Ontario|New Brunswick|Nova Scotia
Food|About how many litres of sap make one litre of maple syrup?|40|4|10|100
Food|What is the round Canadian doughnut-hole treat called?|Timbit|Butter ball|Beignet|Munchkin only
Food|What is a BeaverTail in Canada?|Flat fried dough|Smoked fish|A sausage|A type of poutine
Food|What dip do Haligonians put on a donair?|Sweet, garlicky condensed-milk sauce|Ketchup|Hot mustard|Hollandaise
Food|Which pancake-like Finnish treat is Thunder Bay known for?|Finnish pancakes, or lättyjä|Blini|Crumpets|Johnnycakes
Food|What pink-iced local pastry is Thunder Bay famous for?|The Persian|The Danish|The Nanaimo|The Beavertail
Food|What was the Persian pastry said to be named after?|General "Black Jack" Pershing|Persian rugs|A cat|A bakery street
Food|What meat is in a traditional shepherd's pie?|Lamb|Beef|Pork|Chicken
Food|What meat is bacon usually made from?|Pork|Beef|Turkey|Lamb
Food|What animal does venison come from?|Deer|Rabbit|Sheep|Goat
Food|What animal does veal come from?|Calf|Lamb|Goat|Deer
Food|What animal does mutton come from?|Adult sheep|Goat|Deer|Pig
Food|What part of the cow is brisket?|The chest|The tail|The leg|The back
Food|What is sweetbread?|An animal's thymus or pancreas|A cake|A raisin loaf|A bread pudding
Food|What are Rocky Mountain or prairie oysters?|Bull testicles|River clams|Fried mushrooms|Fish eggs
Food|What is tripe?|Stomach lining|Tongue|Kidney|Liver
Food|What is sashimi?|Sliced raw fish without rice|Rolled rice and seaweed|Fried shrimp|Fish soup
Food|What is the green paste served with sushi?|Wasabi|Pesto|Guacamole|Matcha
Food|What pink food is served with sushi to clean your palate?|Pickled ginger|Radish|Salmon|Beet
Food|Which rice dish is Spain's Valencia known for?|Paella|Risotto|Pilaf|Biryani
Food|What sauce is on eggs Benedict?|Hollandaise|Béchamel|Marinara|Alfredo
Food|What sauce is made from flour, butter and milk?|Béchamel|Hollandaise|Pesto|Chimichurri
Food|What do you call flour and fat cooked to thicken sauce?|Roux|Stock|Jus|Brine
Food|What is a mirepoix?|Diced onion, carrot and celery|A meringue|A cheese sauce|A fish stew
Food|What three vegetables make Cajun cooking's "holy trinity"?|Onion, celery and bell pepper|Onion, carrot and garlic|Tomato, corn and beans|Leek, potato and peas
Food|What raising agent is baking powder's main part?|Baking soda|Yeast|Salt|Cornstarch
Food|What does yeast eat to make bread rise?|Sugar|Salt|Oil|Water
Food|What is bread without a raising agent called?|Unleavened|Gluten-free|Wholemeal|Sourdough
Food|What protein makes bread dough stretchy?|Gluten|Casein|Collagen|Lactose
Food|What sugar is found in milk?|Lactose|Fructose|Glucose|Maltose
Food|What is the main sugar in fruit called?|Fructose|Lactose|Dextrin|Galactose
Food|What do vegans avoid?|All animal products|Only meat|Only dairy|Only gluten
Food|What do pescatarians eat that vegetarians do not?|Fish|Chicken|Eggs|Cheese
Food|Which food never spoils if kept sealed, and was found in Egyptian tombs?|Honey|Bread|Cheese|Olives
Food|Which vitamin is a carrot best known for giving you?|Vitamin A|Vitamin C|Vitamin D|Vitamin K
Food|What was Coca-Cola first sold as?|A medicinal tonic|A cleaner|A wine|A perfume
Food|What food did the Earl of Sandwich give his name to?|The sandwich|The bun|The burger|The scone
Food|Where was the ice cream cone made famous in 1904?|The St. Louis World's Fair|Paris|Coney Island|Rome
Food|Which fast food chain has golden arches?|McDonald's|Burger King|Wendy's|A&W
Food|Which chain was started by Colonel Sanders?|KFC|Popeyes|Arby's|Mary Brown's
Food|Which hockey player co-founded a Canadian coffee and doughnut chain?|Tim Horton|Eddie Shack|Gordie Howe|Johnny Bower
Food|What city was the first Tim Hortons in?|Hamilton|Toronto|Sudbury|Ottawa
Food|Hawaiian pizza was invented in which country?|Canada|United States|Italy|Australia
Food|Which toppings make a Hawaiian pizza?|Ham and pineapple|Shrimp and coconut|Bacon and mango|Spam and egg
Food|What is the hole in a doughnut for?|Even cooking|Holding it|Saving dough only|Decoration only
`;
