export default [
{ id: 'meaning', cat: 'Words', q: 'What does "{k}" mean?', rows: `
gregarious=Sociable;taciturn=Saying very little;ubiquitous=Found everywhere;ephemeral=Lasting a very short time;benevolent=Kind and generous;frugal=Careful with money;arid=Very dry;candid=Honest and direct;diligent=Hard-working;lethargic=Low on energy;meticulous=Very careful about details;nostalgic=Longing for the past;obstinate=Stubborn;pristine=Perfectly clean;reluctant=Unwilling;serene=Calm and peaceful;tedious=Long and boring;verbose=Using too many words;whimsical=Playful and fanciful;zealous=Full of eager energy;ambiguous=Having more than one meaning;brusque=Short and rude;clandestine=Kept secret;dubious=Doubtful;eloquent=Good with words;fickle=Always changing its mind;gullible=Easily fooled;haughty=Proud and snobbish;impeccable=Without fault;jovial=Cheerful and friendly;malevolent=Wishing harm;nocturnal=Active at night;opulent=Rich and luxurious;quaint=Charmingly old-fashioned;robust=Strong and sturdy;timid=Shy and easily scared;unanimous=Agreed by everyone;voracious=Wanting huge amounts, as of food;wary=Cautious of danger;audacious=Very bold;bucolic=Of the peaceful countryside;cumbersome=Heavy and awkward to carry;defunct=No longer working or existing;extrovert=An outgoing person;flabbergasted=Extremely surprised;grotesque=Ugly in a shocking way;inevitable=Sure to happen;lucrative=Making a lot of money;novice=A beginner;ominous=Suggesting something bad is coming;pensive=Deep in thought;resilient=Quick to recover;scarce=Hard to find;trivial=Not important;vacant=Empty;woeful=Very sad
to procrastinate=Put things off;to exacerbate=Make worse;to mitigate=Make less severe;to abdicate=Give up a throne;to capitulate=Give in;to embellish=Add extra details;to fabricate=Make up or build;to hoard=Store more than you need;to meander=Wander along a winding path;to plummet=Fall fast;to reminisce=Talk about old times;to scrutinize=Look at very closely;to concur=Agree;to deter=Put someone off doing something;to emulate=Copy in order to match;to jettison=Throw overboard;to lament=Mourn aloud;to pilfer=Steal small things;to quench=Satisfy a thirst;to ruminate=Think it over slowly
a facade=The front of a building, or a false front;a quandary=A tricky decision;a paradox=Something that seems to contradict itself;a debacle=A total failure;an epiphany=A sudden realization;a cacophony=A harsh mix of sounds;a feud=A long quarrel;a hiatus=A break;a nemesis=A long-time rival;an oxymoron=Two opposite words used together;a pseudonym=A false name;a quagmire=Boggy ground, or a mess;a rendezvous=A planned meeting;a stowaway=Someone hiding aboard;a vendetta=A long campaign of revenge;a zenith=The highest point;a charlatan=A fake expert;a glutton=Someone who eats too much;a hermit=Someone who lives alone;a kleptomaniac=Someone who can't stop stealing;a lexicon=A vocabulary;a philanthropist=Someone who gives money to good causes;a skeptic=Someone who doubts;a virtuoso=A brilliant performer` },
{ id: 'phobia', cat: 'Words', q: 'What is a fear of {k} called?', rows: `
small spaces=Claustrophobia;open or crowded spaces=Agoraphobia;snakes=Ophidiophobia;water=Aquaphobia;clowns=Coulrophobia;the number 13=Triskaidekaphobia;the dark=Nyctophobia;dogs=Cynophobia;cats=Ailurophobia;germs=Mysophobia;fire=Pyrophobia;flying=Aerophobia;foreigners or strangers=Xenophobia;thunder and lightning=Astraphobia;blood=Hemophobia;insects=Entomophobia;birds=Ornithophobia;needles=Trypanophobia;deep water=Thalassophobia;speaking in public=Glossophobia;dentists=Dentophobia;clusters of small holes=Trypophobia;being without your phone=Nomophobia;Friday the 13th=Paraskevidekatriaphobia;ghosts=Phasmophobia` },
{ id: 'root', cat: 'Words', q: 'In words, what does "{k}" mean?', rows: `
bio-=Life;geo-=Earth;hydro-=Water;thermo-=Heat;photo-=Light;chrono-=Time;psycho-=Mind;cardio-=Heart;tele-=Far away;micro-=Very small;mega-=Very large;anti-=Against;pre-=Before;post-=After;sub-=Under;inter-=Between;auto-=Self;omni-=All;poly-=Many;mono-=One;pseudo-=False;neo-=New;astro-=Star;biblio-=Book;derma-=Skin;osteo-=Bone;pyro-=Fire;-phobia=Fear of;-ologist=Someone who studies;-cide=Killing of;-vore=One who eats;retro-=Backwards;semi-=Half;equi-=Equal;circum-=Around;trans-=Across;ultra-=Beyond;xeno-=Strange or foreign;dino-, as in dinosaur,=Terrible` },
{ id: 'prefixnum', cat: 'Words', num: 1, q: 'What number does "{k}" stand for?', rows: `
uni-=1;bi-=2;tri-=3;quad-=4;penta-=5;hepta-=7;octo-=8;nona-=9;deca-=10;centi-, as in century,=100;milli-, as in millennium,=1000` },
{ id: 'loan', cat: 'Words', never: ['Eastern Algonquian languages', 'Algonquian languages, through French', 'Chinese', 'Chinese (Hokkien)', 'Irish', 'Gaelic', 'Taíno, through Spanish'], q: 'Which language did English get the word "{k}" from?', rows: `
tsunami=Japanese;ballet=French;piano=Italian;kayak=Inuktitut;ketchup, most likely,=Chinese (Hokkien);shampoo=Hindi;algebra=Arabic;robot=Czech;yacht=Dutch;sauna=Finnish;ombudsman=Swedish;boomerang=Dharug, an Aboriginal language;chocolate=Nahuatl;tattoo=Polynesian languages;wanderlust=German;karaoke=Japanese;graffiti=Italian;patio=Spanish;safari=Swahili;ski=Norwegian;geyser=Icelandic;vodka=Russian;goulash=Hungarian;yogurt=Turkish;bungalow=Hindi;coffee, by way of Turkish,=Arabic;boss=Dutch;hurricane=Taíno, through Spanish;emoji=Japanese;moose=Eastern Algonquian languages;toboggan=Algonquian languages, through French;igloo=Inuktitut;whisky=Gaelic;bagel=Yiddish;taekwondo=Korean;feng shui=Chinese;zeitgeist=German;déjà vu=French;fjord=Norwegian;parka=Nenets, through Russian;galore=Irish;poltergeist=German;mosquito=Spanish;paparazzi=Italian;entrepreneur=French` },
{ id: 'latin', cat: 'Words', q: 'What does "{k}" mean?', rows: `
et cetera=And the rest;i.e.=That is;ad hoc=For this one purpose;bona fide=Genuine;per annum=Each year;pro bono=Done for free;status quo=The way things are now;vice versa=The other way around;quid pro quo=Something for something;persona non grata=An unwelcome person;alma mater=Your old school;caveat emptor=Let the buyer beware;cogito, ergo sum=I think, therefore I am;in vino veritas=In wine there is truth;mea culpa=My fault;tempus fugit=Time flies;veni, vidi, vici=I came, I saw, I conquered;terra firma=Solid ground;magnum opus=Someone's greatest work;modus operandi=A way of working;post mortem=After death;ad nauseam=Until it makes you sick
faux pas=A social blunder;c'est la vie=That's life;déjà vu=A feeling it has happened before;joie de vivre=Joy of living;femme fatale=A dangerously attractive woman;carte blanche=Freedom to do as you like;crème de la crème=The very best;double entendre=A phrase with two meanings;en route=On the way;hors d'oeuvre=A small starter;je ne sais quoi=A quality hard to describe;savoir faire=Knowing how to act;nom de plume=A pen name;à la carte=Ordered as separate dishes;au revoir=Goodbye
schadenfreude=Pleasure in others' bad luck;doppelgänger=A lookalike;kaput=Broken;gesundheit=Good health;hasta la vista=See you later;mi casa es su casa=My house is your house;que sera, sera=What will be, will be;hakuna matata=No worries;al fresco=Outdoors;prima donna=A leading lady, or a diva;incognito=In disguise` },
{ id: 'idiom', cat: 'Words', q: 'What does the saying "{k}" mean?', rows: `
break a leg=Good luck;piece of cake=Very easy;under the weather=Feeling ill;hit the hay=Go to bed;spill the beans=Give away a secret;bite the bullet=Do something hard you've been avoiding;cost an arm and a leg=Be very expensive;once in a blue moon=Very rarely;let sleeping dogs lie=Don't stir up old trouble;the ball is in your court=It's your turn to act;burn the midnight oil=Work late into the night;barking up the wrong tree=Looking in the wrong place;kick the bucket=Die;pull someone's leg=Tease someone;cut corners=Do a job badly to save time;add fuel to the fire=Make a bad thing worse;beat around the bush=Avoid the point;bury the hatchet=Make peace;cold feet=Second thoughts from nerves;cry wolf=Raise a false alarm;get out of hand=Go out of control;hit the nail on the head=Be exactly right;in hot water=In trouble;jump on the bandwagon=Join what's popular;keep your chin up=Stay cheerful;miss the boat=Be too late;on the fence=Undecided;out of the blue=Without warning;rain cats and dogs=Rain very hard;see eye to eye=Agree;the last straw=The final thing you can take;throw in the towel=Give up;turn over a new leaf=Make a fresh start;when pigs fly=Never;wrap your head around it=Manage to understand;bite off more than you can chew=Take on too much;a storm in a teacup=A big fuss over little;the elephant in the room=An obvious problem nobody mentions;Achilles heel=A weak spot;white elephant=A costly thing nobody needs;red herring=A misleading clue;dark horse=A surprise contender;wild goose chase=A pointless search` },
{ id: 'spell', cat: 'Words', q: 'Which spelling is right?', spell: 1, rows: `
Accommodate=Acommodate,Accomodate,Acomodate;Rhythm=Rythm,Rhythem,Rythym;Embarrass=Embarass,Embaras,Emberrass;Occurrence=Occurence,Occurance,Ocurrence;Restaurant=Restaraunt,Resturant,Restaurent;Bureaucracy=Beaurocracy,Bureaucrasy,Burocracy;Conscience=Concience,Conscence,Consciance;Millennium=Millenium,Milennium,Milenium;Maintenance=Maintainance,Maintenence,Maintanence;Pronunciation=Pronounciation,Pronunsiation,Pronuncation;Questionnaire=Questionaire,Questionnare,Questionare;Weird=Wierd,Weerd,Weired;Receive=Recieve,Receeve,Receve;Mischievous=Mischievious,Mischevous,Mischeivous;Privilege=Priviledge,Privelege,Privlege;Vacuum=Vaccuum,Vaccum,Vacume;Calendar=Calender,Calandar,Calander;Government=Goverment,Governmant,Govermant;Tomorrow=Tommorow,Tommorrow,Tomorow;Beginning=Begining,Beggining,Beginnning;Cemetery=Cemetary,Cematery,Semetery;Grammar=Grammer,Gramar,Gramer;Broccoli=Brocolli,Broccolli,Brocoli;Independent=Independant,Indipendent,Indapendent;Lieutenant=Leutenant,Lieutenent,Liutenant;Parallel=Paralell,Parrallel,Paralel;Perseverance=Perserverance,Perseverence,Persaverance;Possession=Posession,Possesion,Posesion;Pharaoh=Pharoah,Faraoh,Pharoh;Supersede=Supercede,Superceed,Superseed;Threshold=Threshhold,Treshold,Thresold;Unnecessary=Unecessary,Unneccessary,Unnecesary;Wednesday=Wensday,Wendesday,Wednsday;February=Febuary,Februery,Feburary;Library=Libary,Librery,Libery;Surprise=Suprise,Surprize,Serprise;Ecstasy=Ecstacy,Extasy,Ecstesy;Liaison=Liason,Liasion,Leaison;Hygiene=Hygeine,Higiene,Hygene;Fluorescent=Florescent,Flourescent,Fluorecent` },
{ id: 'demonym', cat: 'Words', q: 'What do you call someone from {k}?', rows: `
Denmark=A Dane;Poland=A Pole;Finland=A Finn;Sweden=A Swede;Turkey=A Turk;Wales=Welsh;Switzerland=Swiss;Portugal=Portuguese;the Netherlands=Dutch;Greece=A Greek;Iceland=An Icelander;Cyprus=A Cypriot;Peru=Peruvian;the Philippines=Filipino;New Zealand, informally,=A Kiwi;Liverpool=A Liverpudlian;Glasgow=A Glaswegian;Monaco=Monégasque;Halifax=A Haligonian;Newfoundland=A Newfoundlander;Winnipeg=A Winnipegger;Toronto=A Torontonian;Vancouver=A Vancouverite;Sydney=A Sydneysider;Los Angeles=An Angeleno;Moscow=A Muscovite;Manchester=A Mancunian;Michigan=A Michigander;Indiana=A Hoosier` },
{ id: 'thanks', cat: 'Words', q: 'In which language does "{k}" mean "thank you"?', rows: `
gracias=Spanish;merci=French;danke=German;grazie=Italian;obrigado=Portuguese;arigato=Japanese;spasibo=Russian;xièxie=Mandarin;kiitos=Finnish;tack=Swedish;dziękuję=Polish;efharistó=Greek;shukran=Arabic;toda=Hebrew;miigwech=Ojibwe;gamsahamnida=Korean;dank je=Dutch;teşekkürler=Turkish;asante=Swahili;mahalo=Hawaiian;köszönöm=Hungarian;diolch=Welsh;salamat=Filipino;terima kasih=Malay or Indonesian` },
];
export const HAND = `
Words|What is a word that means the same as another called?|Synonym|Antonym|Homonym|Acronym
Words|What do you call words that sound the same but differ in meaning, like "sea" and "see"?|Homophones|Synonyms|Antonyms|Anagrams
Words|What is a describing word called?|Adjective|Verb|Noun|Pronoun
Words|What is a doing word called?|Verb|Noun|Adjective|Preposition
Words|What is a word for a person, place or thing called?|Noun|Verb|Adverb|Adjective
Words|Which word type are "he", "she" and "they"?|Pronouns|Verbs|Adjectives|Conjunctions
Words|Which word type are "and", "but" and "or"?|Conjunctions|Prepositions|Pronouns|Articles
Words|Which word type are "a", "an" and "the"?|Articles|Pronouns|Adverbs|Verbs
Words|What do you call comparing two things using "like" or "as"?|Simile|Metaphor|Irony|Pun
Words|What do you call a wild exaggeration for effect?|Hyperbole|Simile|Irony|Oxymoron
Words|What do you call a run of words starting with the same sound?|Alliteration|Rhyme|Onomatopoeia|Hyperbole
Words|What do you call a joke that plays on two meanings of a word?|Pun|Riddle|Limerick|Satire
Words|What do you call a sentence that uses every letter of the alphabet?|Pangram|Anagram|Palindrome|Haiku
Words|How many syllables are in a traditional English-style haiku?|17|14|12|20
Words|How many lines does a sonnet have?|14|12|16|10
Words|How many lines does a limerick have?|5|4|6|8
Words|What do you call a word made from two blended words, like "brunch"?|Portmanteau|Compound|Acronym|Idiom
Words|Which two words make "brunch"?|Breakfast and lunch|Bread and lunch|Brown and crunch|Break and munch
Words|Which two words make "smog"?|Smoke and fog|Small and bog|Smell and log|Smut and fog
Words|What mark shows that letters are missing, as in "don't"?|Apostrophe|Comma|Hyphen|Colon
Words|What are the marks … called?|Ellipsis|Dash|Colon|Asterisk
Words|What is the & sign called?|Ampersand|Asterisk|Hashtag|Caret
Words|What is the * sign called?|Asterisk|Ampersand|Tilde|Caret
Words|What is the # sign also called?|Octothorpe|Ampersand|Tilde|Interrobang
Words|What is the ~ sign called?|Tilde|Caret|Umlaut|Cedilla
Words|What is the dot over an "i" called?|Tittle|Serif|Accent|Jot mark
Words|What is a mix of a question mark and exclamation mark called?|Interrobang|Octothorpe|Pilcrow|Ampersand
Words|What is the plural of "goose"?|Geese|Gooses|Goosen|Goose
Words|What is the plural of "ox"?|Oxen|Oxes|Oxii|Ox
Words|What is the plural of "sheep"?|Sheep|Sheeps|Shoop|Sheepen
Words|What is the plural of "criterion"?|Criteria|Criterions|Criterium|Criteriae
Words|What is the plural of "octopus" in most dictionaries?|Octopuses|Octopis|Octopen|Octopus's
Words|What is the past tense of "bring"?|Brought|Bringed|Brang|Brung
Words|What is the past tense of "swim"?|Swam|Swimmed|Swimt|Swim
Words|What is the opposite of "maximum"?|Minimum|Medium|Optimum|Average
Words|What is the opposite of "expand"?|Contract|Extend|Explode|Inflate
Words|What is the opposite of "synonym"?|Antonym|Homonym|Acronym|Pseudonym
Words|What is the opposite of "ally"?|Enemy|Friend|Partner|Neighbour
Words|What is the opposite of "transparent"?|Opaque|Clear|Shiny|Thin
Words|What is the opposite of "nocturnal"?|Diurnal|Eternal|Internal|Dormant
Words|Which letter is the least used in English, by most counts?|Z|X|Y|V
Words|Which letter does no US state name contain?|Q|Z|X|J
Words|Which of these words is an anagram of "listen"?|Silent|Linens|Tinsels|Sleet
Words|Which of these words is an anagram of "earth"?|Heart|Their|Ether|Treat
Words|Which of these words is an anagram of "dusty"?|Study|Duty|Stud|Rusty
Words|Which of these is a palindrome?|Level|Lemon|Lever|Label
Words|Which of these is a palindrome?|Kayak|Canoe|Koala|Karate
Words|Which word has no rhyme that most people know?|Orange|Red|Blue|Green
Words|What is the NATO alphabet word for A?|Alfa|Apple|Able|Adam
Words|What is the NATO alphabet word for B?|Bravo|Baker|Beta|Boy
Words|What is the NATO alphabet word for F?|Foxtrot|Fox|Freddy|Falcon
Words|What is the NATO alphabet word for J?|Juliett|Jack|John|Jupiter
Words|What is the NATO alphabet word for T?|Tango|Tiger|Tom|Texas
Words|What is the NATO alphabet word for W?|Whiskey|William|Water|Window
Words|What is the NATO alphabet word for Z?|Zulu|Zebra|Zero|Zorro
Words|What is the first letter of the Greek alphabet?|Alpha|Beta|Omega|Delta
Words|What is the last letter of the Greek alphabet?|Omega|Alpha|Zeta|Sigma
Words|Which alphabet is Russian written in?|Cyrillic|Latin|Greek|Arabic
Words|Which direction is Arabic written in?|Right to left|Left to right|Top to bottom|Bottom to top
Words|Which language has the most speakers in total, counting second-language speakers?|English|Mandarin|Spanish|Hindi
Words|Which language is spoken by many Indigenous people around Thunder Bay?|Ojibwe|Inuktitut|Mi'kmaq|Haida
Words|What does "Canada" most likely come from, in an Iroquoian language?|Village|Snow|Big river|Maple
Words|What does the word "Ontario" most likely describe?|A great or beautiful lake|A tall tree|A cold wind|A rocky hill
Words|What does the word "alphabet" come from?|Alpha and beta|A Roman king|All the letters|Arabic for "book"
Words|What do people call the study of a family's history?|Genealogy|Geology|Etymology|Biology
Words|Who is a lexicographer?|Someone who writes dictionaries|Someone who draws maps|Someone who studies lizards|Someone who sells books
Words|What does "SOS" officially stand for?|Nothing at all|Save Our Ship|Save Our Souls|Send Out Sailors
Words|What does "AWOL" stand for?|Absent without leave|Away with old loot|All weapons on land|Always walking on left
Words|What does "NASA" stand for?|National Aeronautics and Space Administration|North American Space Agency|National Air and Star Association|New Age Space Academy
Words|What does "scuba" stand for?|Self-contained underwater breathing apparatus|Sea current underwater boat access|Simple cold underwater body armour|Submarine crew utility breathing air
Words|What does "FOMO" stand for?|Fear of missing out|Friends of many others|Full of modern options|Fun only, money off
Words|What does "RIP" on a gravestone stand for?|Rest in peace|Return if possible|Remember in prayer|Risen in paradise
Words|What does "a.m." stand for?|Ante meridiem|After midnight|At morning|Ad mundum
Words|What does "p.m." stand for?|Post meridiem|Past midday|Pre midnight|Per minute
Words|What does "ASAP" stand for?|As soon as possible|All systems are perfect|Always say a prayer|After some appropriate pause
Words|What does "DIY" stand for?|Do it yourself|Done in years|Design in yellow|Drive it yearly
`;
