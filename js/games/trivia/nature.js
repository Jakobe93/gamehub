export default [
{ id: 'baby', cat: 'Nature', never: ['Cub', 'Chick', 'Colt', 'Filly', 'Calf'], q: 'What is a baby {k} called?', rows: `
cat=Kitten;dog=Puppy;cow=Calf;horse=Foal;sheep=Lamb;pig=Piglet;goat=Kid;deer=Fawn;bear=Cub;duck=Duckling;goose=Gosling;frog=Tadpole;owl=Owlet;eagle=Eaglet;hare=Leveret;platypus=Puggle;eel=Elver;spider=Spiderling;pigeon=Squab;turkey=Poult;fox=Kit;penguin=Chick;llama=Cria;hedgehog=Hoglet;young salmon heading to sea=Smolt;young female horse=Filly;young male horse=Colt;oyster, just settled,=Spat;falcon=Eyas;fly=Maggot;butterfly or moth=Caterpillar` },
{ id: 'group', cat: 'Nature', never: ['Herd', 'Colony', 'Pod', 'School', 'Swarm', 'Litter', 'Troop'], q: 'What is a group of {k} called?', rows: `
geese on the ground=Gaggle;fish=School;bees=Swarm;cattle=Herd;owls=Parliament;ravens=Unkindness;flamingos=Flamboyance;giraffes=Tower;whales=Pod;monkeys=Troop;kittens=Litter;elephants=Herd;ants=Colony;foxes=Skulk;larks=Exaltation;peacocks=Ostentation;rhinos=Crash;zebras=Dazzle;hyenas=Cackle;jellyfish=Bloom;kangaroos=Mob;crocodiles on land=Bask;tigers=Ambush;leopards=Leap;bears=Sloth;badgers=Cete;ferrets=Business;starlings in flight=Murmuration;hedgehogs=Array;moles=Labour;porcupines=Prickle;sharks=Shiver;squirrels=Scurry;otters in water=Raft;puppies=Litter;buffalo=Obstinacy;pugs=Grumble;finches=Charm;vultures feeding=Wake;swans in flight=Wedge;turkeys=Rafter;cobras=Quiver;cats=Clowder;camels=Caravan;stingrays=Fever;toads=Knot;apes=Shrewdness;hippos=Bloat` },
{ id: 'class', cat: 'Nature', q: 'What kind of animal is {a} {k}?', rows: `
gecko=Reptile;newt=Amphibian;manta ray=Fish;narwhal=Mammal;kiwi=Bird;axolotl=Amphibian;iguana=Reptile;seahorse=Fish;platypus=Mammal;emu=Bird;salamander=Amphibian;tortoise=Reptile;stingray=Fish;manatee=Mammal;puffin=Bird;toad=Amphibian;crocodile=Reptile;eel=Fish;porpoise=Mammal;albatross=Bird;chameleon=Reptile;hagfish=Fish;echidna=Mammal;condor=Bird;caiman=Reptile;coelacanth=Fish;walrus=Mammal;cassowary=Bird;skink=Reptile;barracuda=Fish;pangolin=Mammal;kookaburra=Bird;tuatara=Reptile;piranha=Fish;aardvark=Mammal;ptarmigan=Bird;anaconda=Reptile;sturgeon=Fish;wombat=Mammal;cormorant=Bird
lobster=Crustacean;octopus=Mollusc;scorpion=Arachnid;ladybug=Insect;crab=Crustacean;snail=Mollusc;tick=Arachnid;cricket=Insect;shrimp=Crustacean;squid=Mollusc;tarantula=Arachnid;moth=Insect;barnacle=Crustacean;clam=Mollusc;mite=Arachnid;dragonfly=Insect;woodlouse=Crustacean;slug=Mollusc;termite=Insect;krill=Crustacean;oyster=Mollusc;cicada=Insect;earthworm=Worm;leech=Worm` },
{ id: 'male', cat: 'Nature', never: ['Doe', 'Buck, or boomer', 'Hen', 'Tom'], q: 'What is a {k} called?', rows: `
male horse=Stallion;female horse=Mare;male chicken=Rooster;female chicken=Hen;male sheep=Ram;female sheep=Ewe;male pig=Boar;female pig=Sow;male cattle=Bull;male goose=Gander;male duck=Drake;female fox=Vixen;male cat=Tom;male swan=Cob;female swan=Pen;female deer=Doe;female goat=Nanny;male goat=Billy;female lion=Lioness;female tiger=Tigress;male turkey=Tom;female donkey=Jenny;male donkey=Jack;male kangaroo=Buck, or boomer;male bee=Drone;male ferret=Hob;female ferret=Jill;male honeybee's mate, the egg-laying one,=Queen;female peafowl=Peahen` },
{ id: 'native', cat: 'Nature', never: ['Africa', 'North America'], q: 'Where do {k} live in the wild?', rows: `
koalas=Australia;kiwis=New Zealand;ring-tailed lemurs=Madagascar;giant pandas=China;polar bears=The Arctic;emperor penguins=Antarctica;Komodo dragons=Indonesia;Tasmanian devils=Australia;capybaras=South America;giraffes=Africa;meerkats=Africa;guanacos, the llama's wild cousins,=South America;hippos=Africa;snowy owls in summer=The Arctic;aye-ayes=Madagascar;platypuses=Australia;mountain gorillas=Africa;walruses=The Arctic;kakapos, the flightless parrots,=New Zealand;fossas=Madagascar;bald eagles=North America;wombats=Australia;musk oxen=The Arctic;gharials, the thin-snouted crocodiles,=India and Nepal;okapis=Africa;toco toucans=South America;prairie dogs=North America;quokkas=Australia;golden snub-nosed monkeys=China;cassowaries' cousins the emus=Australia;tuataras=New Zealand;maned wolves=South America;warthogs=Africa;Adélie penguins=Antarctica` },
{ id: 'dogbreed', cat: 'Nature', q: 'Which country does the {k} dog breed come from?', rows: `
Chihuahua=Mexico;Akita=Japan;Dachshund=Germany;Shih Tzu=China;Corgi=Wales;Saint Bernard=Switzerland;Great Dane=Germany;Rottweiler=Germany;Afghan Hound=Afghanistan;Basenji=Democratic Republic of the Congo;Shiba Inu=Japan;Pug=China;Siberian Husky=Russia;Boxer=Germany;Samoyed=Russia;Irish Wolfhound=Ireland;Rhodesian Ridgeback=Zimbabwe;Komondor, the mop-like one,=Hungary;Newfoundland=Canada;Puli=Hungary;Weimaraner=Germany;Dobermann=Germany` },
];
export const HAND = `
Nature|What is the largest land animal?|African elephant|White rhino|Hippo|Giraffe
Nature|What is the heaviest snake?|Green anaconda|Reticulated python|King cobra|Boa constrictor
Nature|What is the longest snake?|Reticulated python|Green anaconda|King cobra|Black mamba
Nature|What is the longest venomous snake?|King cobra|Black mamba|Rattlesnake|Taipan
Nature|What is the fastest bird in a dive?|Peregrine falcon|Golden eagle|Swift|Hawk
Nature|What is the fastest fish, by most lists?|Sailfish|Tuna|Shark|Salmon
Nature|What is the smallest bird in the world?|Bee hummingbird|Wren|Goldcrest|Finch
Nature|Which bird can fly backwards?|Hummingbird|Swallow|Eagle|Owl
Nature|Which bird has the largest wingspan?|Wandering albatross|Condor|Bald eagle|Pelican
Nature|Which bird lays the largest egg?|Ostrich|Emu|Albatross|Swan
Nature|Which bird is known for tapping on trees?|Woodpecker|Robin|Crow|Jay
Nature|Which bird leaves its eggs in other birds' nests?|Cuckoo|Magpie|Robin|Heron
Nature|Which bird is said to deliver babies?|Stork|Pelican|Swan|Crane
Nature|Which bird is a symbol of peace?|Dove|Eagle|Swan|Owl
Nature|Which flightless bird went extinct in Mauritius?|Dodo|Moa|Great auk|Elephant bird
Nature|What is the national bird of the United States?|Bald eagle|Turkey|Cardinal|Robin
Nature|How far can an owl turn its head, roughly?|270 degrees|180 degrees|360 degrees|90 degrees
Nature|Why are flamingos pink?|The food they eat|They are born pink|The Sun|Mud
Nature|What are baby flamingos' feathers?|Grey|Pink|Black|Orange
Nature|What do we call birds of prey that hunt at night with silent wings?|Owls|Hawks|Kites|Falcons
Nature|What do penguins use their wings for?|Swimming|Flying|Digging|Nothing
Nature|What is a penguin colony's breeding place called?|Rookery|Roost|Den|Warren
Nature|Which parent emperor penguin keeps the egg warm through winter?|The father|The mother|Both take turns daily|Neither
Nature|What is a bird's crop used for?|Storing food|Singing|Hearing|Cooling down
Nature|What does a bird use a gizzard for?|Grinding food|Breathing|Seeing|Laying eggs
Nature|Which big cat cannot fully pull in its claws?|Cheetah|Lion|Leopard|Jaguar
Nature|Which big cat lives in prides?|Lion|Tiger|Leopard|Jaguar
Nature|Which big cat has stripes?|Tiger|Lion|Jaguar|Leopard
Nature|What is another name for the mountain lion?|Cougar|Lynx|Bobcat|Ocelot
Nature|What is a black panther?|A black leopard or jaguar|Its own species|A black lion|A black cougar
Nature|Which wild cat with ear tufts lives in northern Ontario?|Lynx|Ocelot|Serval|Caracal
Nature|What is the largest rodent?|Capybara|Beaver|Porcupine|Marmot
Nature|What is the largest rodent in Canada?|Beaver|Porcupine|Groundhog|Muskrat
Nature|What is the largest member of the deer family?|Moose|Elk|Caribou|White-tailed deer
Nature|What is the biggest bear species?|Polar bear|Black bear|Panda|Sun bear
Nature|Which bear is the most common in Ontario?|Black bear|Grizzly|Polar bear|Sun bear
Nature|What do bears do to get through winter?|Hibernate|Migrate|Moult|Burrow to the sea
Nature|What is a beaver's home called?|Lodge|Den|Sett|Holt
Nature|What is a rabbit's network of tunnels called?|Warren|Sett|Lodge|Form
Nature|What is a badger's home called?|Sett|Warren|Drey|Holt
Nature|What is a squirrel's nest called?|Drey|Sett|Lodge|Aerie
Nature|What is an eagle's nest called?|Eyrie|Drey|Holt|Coop
Nature|What is an otter's den called?|Holt|Sett|Drey|Lair
Nature|What is a wasp nest made of?|Chewed wood pulp|Wax|Mud and honey|Leaves
Nature|What is a honeycomb made of?|Wax|Paper|Mud|Silk
Nature|Which bee lays the eggs in a hive?|The queen|The workers|The drones|All of them
Nature|What happens to a honeybee after it stings a person?|It usually dies|It grows a new stinger|It falls asleep|Nothing
Nature|What dance do honeybees do to show where flowers are?|Waggle dance|Tap dance|Moon dance|Hive hop
Nature|How many wings does a housefly have?|2|4|6|8
Nature|How many wings does a butterfly have?|4|2|6|8
Nature|How many arms does a squid have, not counting its two tentacles?|8|6|10|4
Nature|How many arms does a starfish usually have?|5|4|6|8
Nature|How many eyes do most spiders have?|8|2|6|4
Nature|How many humps does a dromedary camel have?|1|2|3|0
Nature|How many humps does a Bactrian camel have?|2|1|3|0
Nature|What is stored in a camel's hump?|Fat|Water|Milk|Air
Nature|How many stomach chambers does a cow have?|4|1|2|3
Nature|How many toes does a horse have on each foot?|1|2|3|4
Nature|How long is an elephant pregnant, roughly?|22 months|9 months|12 months|6 months
Nature|What are elephant tusks made of?|Ivory|Bone|Keratin|Horn
Nature|What is a rhino's horn made of?|Keratin|Ivory|Bone|Cartilage
Nature|Which elephant has bigger ears?|African|Asian|They are the same|Only babies differ
Nature|What colour is a giraffe's tongue mostly?|Dark purple or black|Pink|Red|White
Nature|How many neck bones does a giraffe have?|7|14|25|50
Nature|What is the only mammal that lays eggs, along with the echidna?|Platypus|Bat|Armadillo|Sloth
Nature|What do we call mammals that carry babies in a pouch?|Marsupials|Rodents|Primates|Monotremes
Nature|Which is the only marsupial found wild in Canada?|Opossum|Raccoon|Wolverine|Skunk
Nature|Which animal rolls into an armoured ball?|Three-banded armadillo|Porcupine|Skunk|Sloth
Nature|What do skunks do when threatened?|Spray a stinky liquid|Play dead|Change colour|Bite their tail
Nature|Which animal plays dead when scared?|Opossum|Skunk|Badger|Moose
Nature|What do porcupines defend themselves with?|Quills|Venom|Shells|Horns
Nature|Which animal's fingerprints are easily confused with a human's?|Koala|Raccoon|Sloth|Bear
Nature|Which animal's droppings are cube shaped?|Wombat|Rabbit|Goat|Kangaroo
Nature|What is the closest living relative of humans, along with the bonobo?|Chimpanzee|Gorilla|Orangutan|Gibbon
Nature|What is the largest primate?|Gorilla|Orangutan|Human|Chimpanzee
Nature|Which ape has red-orange hair?|Orangutan|Gorilla|Bonobo|Gibbon
Nature|What do we call an animal active at night?|Nocturnal|Diurnal|Dormant|Tidal
Nature|What do we call an animal that eats only plants?|Herbivore|Carnivore|Omnivore|Insectivore
Nature|What do we call an animal that eats only meat?|Carnivore|Herbivore|Omnivore|Scavenger
Nature|Which mammal has the thickest fur?|Sea otter|Polar bear|Musk ox|Arctic fox
Nature|What do sea otters use to open shellfish?|Rocks|Their claws|Sticks|Their tails
Nature|What is the largest animal with no backbone?|Colossal squid|Giant octopus|Lion's mane jellyfish|Giant clam
Nature|What colour is octopus blood?|Blue|Red|Green|Clear
Nature|What do octopuses squirt to escape?|Ink|Venom|Water only|Slime
Nature|Which fish inflates into a ball?|Pufferfish|Clownfish|Angelfish|Flounder
Nature|Where do clownfish live for safety?|Sea anemones|Caves|Seaweed|Shells
Nature|Which parent seahorse carries the babies?|The father|The mother|Both|Neither
Nature|What is the largest fish?|Whale shark|Great white shark|Manta ray|Tuna
Nature|What are shark skeletons made of?|Cartilage|Bone|Keratin|Shell
Nature|Which shark has a wide, flat head?|Hammerhead|Mako|Nurse|Tiger
Nature|Which whale has a long spiral tusk?|Narwhal|Beluga|Orca|Humpback
Nature|Which whale is white and nicknamed the canary of the sea?|Beluga|Narwhal|Orca|Minke
Nature|What is an orca really?|The largest dolphin|A shark|A small whale shark|A porpoise
Nature|What do blue whales mostly eat?|Krill|Squid|Seals|Tuna
Nature|What do whales breathe through?|A blowhole|Gills|Their skin|Their fins
Nature|What are the eyes of a scallop?|Many and small|Two and large|It has none|One
Nature|Which sea creature can grow back a lost arm?|Starfish|Shark|Seal|Sea turtle
Nature|Which jellyfish-like creature is really a colony?|Portuguese man o' war|Moon jelly|Box jellyfish|Lion's mane
Nature|What is coral?|Tiny animals|A plant|A rock|A fungus
Nature|What do sea turtles come ashore to do?|Lay eggs|Sleep|Eat|Shed their shells
Nature|Can a turtle leave its shell?|No, it is part of its skeleton|Yes, to grow|Only when young|Only in water
Nature|What do snakes smell with?|Their tongue|Their tail|Their skin|Their teeth
Nature|What do rattlesnakes have on the end of their tail?|A rattle of keratin|A stinger|A fin|A light
Nature|How does a boa constrictor kill?|Squeezing|Venom|Drowning|Stinging
Nature|What is the difference between venom and poison?|Venom is injected|Venom is weaker|Poison is only from plants|There is none
Nature|Which lizard can run on water?|Basilisk|Gecko|Iguana|Skink
Nature|Which lizard can drop its tail to escape?|Gecko|Komodo dragon|Chameleon|Gila monster
Nature|What do frogs breathe through as well as lungs?|Their skin|Their feet|Their ears|Their tongue
Nature|What do we call a frog's change from tadpole to adult?|Metamorphosis|Moulting|Mutation|Migration
Nature|What is a monarch butterfly caterpillar's only food?|Milkweed|Oak leaves|Grass|Clover
Nature|Where do eastern Canada's monarch butterflies fly for winter?|Mexico|Florida|Cuba|Brazil
Nature|What does a moth caterpillar spin for silk cloth?|A cocoon|A web|A hive|A nest
Nature|What do fireflies use their light for?|Finding mates|Seeing at night|Keeping warm|Scaring frogs
Nature|Which insect can lift many times its own weight and lives in colonies?|Ant|Mosquito|Moth|Dragonfly
Nature|Which mosquitoes bite?|Females|Males|Both equally|Only young ones
Nature|What do termites eat?|Wood|Meat|Nectar|Mud
Nature|Which spider is known for a red hourglass?|Black widow|Tarantula|Wolf spider|Daddy longlegs
Nature|What is the largest spider by weight?|Goliath birdeater|Black widow|Wolf spider|Huntsman
Nature|How many body parts does an insect have?|3|2|4|5
Nature|How many body parts does a spider have?|2|3|4|1
Nature|What is the tallest type of tree in the world?|Coast redwood|Giant sequoia|Douglas fir|Eucalyptus
Nature|What is the largest type of tree by volume?|Giant sequoia|Coast redwood|Oak|Baobab
Nature|What do acorns grow into?|Oak trees|Maple trees|Pine trees|Birch trees
Nature|Which tree has white, papery bark?|Birch|Oak|Maple|Pine
Nature|Which tree drops its needles every fall?|Tamarack|Spruce|Pine|Fir
Nature|What is Ontario's official flower?|White trillium|Lady's slipper|Wild rose|Lilac
Nature|What is Ontario's official tree?|Eastern white pine|Sugar maple|White birch|Red oak
Nature|What are trees that lose their leaves in fall called?|Deciduous|Evergreen|Coniferous|Tropical
Nature|What are trees that carry cones called?|Conifers|Palms|Deciduous|Ferns
Nature|How can you tell the age of a cut tree?|Count its rings|Measure its roots|Count its leaves|Weigh it
Nature|What is the fastest growing plant?|Bamboo|Oak|Cactus|Grass
Nature|Which plant catches flies by snapping shut?|Venus flytrap|Pitcher plant|Sundew|Orchid
Nature|Which plant do you rub on a burn?|Aloe vera|Poison ivy|Mint|Nettle
Nature|What does poison ivy have in groups of three?|Leaflets|Berries|Thorns|Flowers
Nature|What part of the plant takes in water?|Roots|Leaves|Petals|Stem tip
Nature|What part of a flower makes pollen?|Stamen|Petal|Sepal|Stigma
Nature|Which flower turns to face the Sun when young?|Sunflower|Tulip|Rose|Lily
Nature|Which flower do vanilla pods come from?|Orchid|Lily|Rose|Jasmine
Nature|Which flower is linked with opium?|Poppy|Lily|Daisy|Lotus
Nature|What is the largest single flower in the world, known for its stink?|Rafflesia|Sunflower|Lotus|Magnolia
Nature|What do dandelions turn into?|Puffy seed heads|Berries|Bulbs|Cones
Nature|Which animal builds dams?|Beaver|Otter|Muskrat|Mink
Nature|Which animal can sleep standing up?|Horse|Dog|Cat|Rabbit
Nature|Which animal is the ship of the desert?|Camel|Horse|Donkey|Ostrich
Nature|Which animal is famous for laughing sounds?|Spotted hyena|Jackal|Wolf|Wild dog
Nature|Which animal has the most powerful bite measured?|Saltwater crocodile|Lion|Hippo|Great white shark
Nature|Which dinosaur had three horns?|Triceratops|Stegosaurus|Ankylosaurus|Brachiosaurus
Nature|Which dinosaur had plates down its back?|Stegosaurus|Triceratops|Diplodocus|Velociraptor
Nature|What does "Tyrannosaurus rex" mean?|Tyrant lizard king|Terrible big tooth|King of beasts|Giant meat eater
Nature|What does "dinosaur" mean?|Terrible lizard|Big bird|Old bone|Giant reptile king
Nature|Which dinosaur had a club on its tail?|Ankylosaurus|Stegosaurus|Allosaurus|Iguanodon
Nature|What living animals are descended from dinosaurs?|Birds|Crocodiles|Turtles|Frogs
Nature|How big was a real Velociraptor?|About the size of a turkey|As tall as a man|As big as a bus|As big as a horse
Nature|Were pterodactyls dinosaurs?|No, they were flying reptiles|Yes|No, they were birds|No, they were bats
Nature|What Ice Age elephant had long shaggy hair?|Woolly mammoth|Mastodon cat|Megalodon|Smilodon
Nature|What was the megalodon?|A giant shark|A giant sloth|A giant bird|A giant crocodile
Nature|What is the better known name of Smilodon?|Sabre-toothed cat|Cave bear|Dire wolf|Woolly rhino
Nature|What covers a polar bear, seen up close?|Clear, hollow hairs|White hairs|Yellow hairs|Feathers
Nature|What is the wolverine a member of?|The weasel family|The wolf family|The bear family|The cat family
Nature|What do we call a cross between a horse and a donkey?|Mule|Zebroid|Pony|Ox
Nature|What do we call a cross between a lion and a tiger?|Liger|Leopon|Jaglion|Tigard
Nature|What is a female elephant that leads the herd called?|Matriarch|Queen|Alpha|Duchess
Nature|What do goats and cows chew again after swallowing?|Cud|Bark|Hay bale|Rind
Nature|What is wool sheared from?|Sheep|Cows|Horses|Pigs
Nature|Which goat gives very soft, costly wool?|Cashmere goat|Mountain goat|Pygmy goat|Boer goat
Nature|What does a cat use its whiskers for?|Sensing space around it|Hearing|Tasting|Cleaning
Nature|Which cat breed has no fur?|Sphynx|Persian|Siamese|Maine Coon
Nature|Which cat breed often has no tail?|Manx|Bengal|Ragdoll|Burmese
Nature|What is the most common blood-hungry pest on a northern Ontario trail in May?|Blackfly|Cockroach|Termite|Locust
Nature|What do loons do that makes them famous?|Eerie calls|Building dams|Running fast|Sleeping upside down
Nature|What freshwater fish is known for its glassy eyes and is prized in Ontario?|Walleye|Perch|Carp|Catfish
`;
