// Blame the Goose: every built-in card, written for this game. One card a line. A prompt's ___ is a blank; a prompt with
// none is a question with one answer. Answers are things or doings, no capital and no full stop, so they fit any blank.
// CLEAN is safe for work. DIRTY is for adults: rude, never cruel about who someone is, and no real people. Neither deck mentions kids,
// because the two can be mixed.
const list = s => s.trim().split('\n').map(x => x.trim()).filter(Boolean);
export const CLEAN_P = list(`
The meeting could have been an email, but the email could have been ___.
Sorry I'm late. I got stuck behind ___.
My smartwatch just congratulated me on ___.
The potluck was going fine until someone brought ___.
Grandpa's secret to a long life? ___.
This year's team-building exercise is ___.
Welcome aboard. In the seat pocket in front of you, you'll find ___.
Breaking news: local man defeated by ___.
The dog ate my tax return. Then the dog discovered ___.
Nothing ruins a camping trip like ___.
I'd like to return this. It came with ___.
The new office policy bans ___.
My horoscope says to beware of ___.
Our Wi-Fi password is now ___.
Why is there a line outside the washroom?
What did the raccoons get into this time?
What's really in the staff room fridge?
Coming this winter to a theatre near you: ___, the musical.
The wedding was beautiful, apart from ___.
Scientists have finally found the cause of ___.
My landlord says ___ counts as a feature.
For my next trick, I'll need a volunteer and ___.
The haunted house was mostly ___.
Step one: buy a boat. Step two: ___.
I didn't choose this life. It was chosen for me by ___.
The museum's newest exhibit is ___.
Every office has one guy who won't stop talking about ___.
What finally broke the photocopier?
The opera was ruined by ___.
My therapist says I need less screen time and more ___.
Turn left at the lights, then right at ___.
The mechanic looked under the hood and found ___.
Your parcel was delivered and left with ___.
The best part of waking up at 5 a.m. is ___.
I'm not a hoarder. I just really need ___.
In lieu of flowers, please send ___.
The town's new mascot is ___.
Congratulations! You've won a lifetime supply of ___.
The recipe calls for two eggs, a cup of flour and ___.
What's the goose guarding?
Who really runs this town?
The neighbours complained about ___ again.
Nobody at the gym talks about ___.
I peaked at my first job, thanks to ___.
Our flight is delayed because of ___.
My autobiography is called "___ and Other Mistakes".
The fire drill revealed our biggest weakness: ___.
The replacement manager's whole plan was just ___.
A true Canadian winter needs snow, a shovel and ___.
What did I leave on the roof of the car?
The escape room's final puzzle was ___.
This hot sauce is rated somewhere between "mild" and ___.
I can explain the dent. It was ___.
I've trained for this moment my whole life: ___.
The aliens landed, took one look at ___ and left.
On the seventh day, he rested. On the eighth, ___.
You can't spell "professional" without ___.
The only thing on the radio out here is ___.
What's keeping the upstairs neighbours so busy?
The magician pulled ___ out of his hat.
My cooking has been compared to ___.
In case of emergency, break glass and use ___.
What's under the tarp?
The self-checkout keeps accusing me of ___.
Before there was television, people had ___.
Nothing says "I love you" like ___.
The boss retired early to focus on ___.
The gift shop sells postcards, magnets and ___.
Our bowling team is named after ___.
What's the worst thing to find in a snowbank?
The secret ingredient isn't love. It's ___.
First prize is a trip to Mexico. Second prize is ___.
Everything I know, I learned from ___.
The documentary narrator whispered, "And here we see ___."
The company Christmas party has been replaced with ___.
Doctors hate him! He cured boredom with ___.
The lighthouse keeper's only friend was ___.
My fitness plan is mostly ___.
One day I'll be paid for ___.
This isn't a mid-life crisis. This is ___.
The fortune cookie simply said, "___."
How did you lose your eyebrows?
The cat has been plotting ___ for years.
Step aside, folks. I'm certified in ___.
I went out for milk and came home with ___.
It's all fun and games until ___ meets ___.
Forget cats and dogs. It's raining ___ and ___.
I traded ___ for ___ and I regret nothing.
First came ___. Then came ___. Then came the insurance adjuster.
The perfect date: ___, followed by ___.
My résumé lists two skills: ___ and ___.
In a world run by ___, one hero dares to try ___.
The only things certain in life are ___ and ___.
Roses are red, violets are blue, I came for ___ and stayed for ___.
Peanut butter and jam. Salt and pepper. ___ and ___.
`);
export const CLEAN_A = list(`
a goose with a grudge
nine unsupervised accountants
the last good parking spot
a casserole of unknown age
aggressive small talk
one very confident pigeon
a trampoline in a windstorm
somebody's aunt
a haunted air fryer
forty pounds of loose shrimp
the wrong Zoom background
a kazoo solo
pretending to read the terms and conditions
an expired coupon
a suspiciously wet handshake
reply-all
sixteen cats in a trench coat
a motivational poster of an eagle
clapping when the plane lands
a moose in the drive-thru
interpretive dance
the good scissors
a possum with a business degree
Grandma's competitive streak
bagpipes at dawn
a hot tub full of soup
microwaving fish at work
a minivan with flames painted on it
the world's saddest birthday clown
screaming into a pillow
a spreadsheet with feelings
duct tape and optimism
crying in a parking lot
a single damp sock
a potato that looks like the boss
running up a down escalator
an unlicensed petting zoo
karaoke at 9 a.m.
the haunted doll nobody will claim
passive-aggressive sticky notes
a beaver with a permit
an entire wheel of cheese
glitter, everywhere, forever
a participation trophy
the neighbour's leaf blower
a llama in a bow tie
explaining the rules for forty minutes
jazz hands
a raccoon wearing my hat
a canoe with a slow leak
an emergency perm
falling asleep in a wheelbarrow
a very small horse
the office chair that sinks
winning an argument in the shower
a bucket of lukewarm gravy
waving at someone who wasn't waving at me
the forbidden Tupperware
a snowman with a dark past
the group chat
a snowplow driver on his break
trying to fold a fitted sheet
a drone full of bees
a crockpot named Doug
unsolicited advice
a bouncy castle in the living room
a clown car with a check engine light
three raw onions and a dream
Dad's vacation shorts
an aggressively friendly barista
the squeaky floorboard of betrayal
a novelty-sized cheque
being chased by swans
a swarm of tiny umbrellas
sleepwalking to the fridge
the last slice of pizza
a grown man on a tricycle
assembling furniture without the instructions
an owl who knows too much
a shopping cart with one bad wheel
lying about having seen that show
an ice cream truck at midnight
a mysterious puddle
a squirrel with a filing system
three hours of slideshow
the hand dryer that does nothing
a bagel stuck in the toaster
the wrong end of a hockey stick
an invisible fence for coworkers
a jar labelled "do not"
moustache wax
a tuba full of pudding
losing a staring contest with a cow
the loudest chip bag ever made
a very long goodbye at the front door
a suspicious number of candles
winter tires in July
a haunted corn maze
stepping on a building block
running from my responsibilities
an alpaca named Kevin
a lifetime of poor posture
a jug of maple syrup and no plan
the printer's personal vendetta
hiding from the neighbours
a ferret on a leash
one enormous pancake
pocket lint
a stolen garden gnome
the elevator going silent
gluten-free gluten
a wizard with a parking ticket
arguing with a parrot
a treadmill used only for laundry
the ghost of a former mall
a lasagna thrown with love
an itchy sweater from Nana
a fish tank full of ranch dressing
one shoe
overcooked broccoli
the mandatory fun committee
a goat on the roof
dropping my phone on my face
a second, smaller hat
a very emotional weather forecast
seventeen unread voicemails
a frozen turkey rolling downhill
crossing the border with too much cheese
a bear at the bird feeder
an apology ham
yelling "surprise" at the wrong house
the last lifeboat
a blender with no lid
a sandwich from a gas station
socks with sandals
my own reflection in a dark screen
hot glue
the slow clap
a pirate with a desk job
snoring in four languages
an ominous honk
a slightly used parachute
a conga line at a funeral
the third alarm clock
an avocado that gave up
a robot vacuum with ambition
being the only one in costume
a mattress on the highway
the free sample lady
an old man yelling at a cloud of mosquitoes
a pyramid of canned beans
elbow patches
a badly timed sneeze
an unpaid parking ticket from 1998
a ladder and bad judgement
a goldfish with tenure
cold spaghetti
the long way around
the Bermuda Triangle of socks
a sock puppet's testimony
a suspiciously cheap flight
an accordion with no off switch
a walk-in freezer full of secrets
getting my tie caught in the shredder
a hibernating accountant
fourteen identical beige jackets
wrestling a deck chair
the confidence of a rooster in a cape
a scarecrow with better clothes than me
a beard full of crumbs
the world's okayest lifeguard
a pigeon-operated crane
a kayak full of cats
one good knee
a garage sale treasure
a door that says pull, being pushed
an extremely local celebrity
a birthday card signed by nobody I know
the wind chill
a tactical nap
leftover Halloween candy in March
a snowplow at full speed
wearing a cape to the dentist
a lawn flamingo uprising
warm milk and regret
a deer standing in the canned goods aisle
a foghorn for an alarm clock
an unreasonable amount of soup
Kevin from accounting
two seagulls and a stolen sandwich
the instructions, in a language I don't speak
bubble wrap
forgetting my own phone number
a very stern librarian
an inflatable crocodile
the sound a modem makes
a barbershop quartet that won't leave
a taxidermy walrus
a hat made of smaller hats
half a plan
rolling down a hill for no reason
a curling stone through the window
beef jerky from an unmarked bag
a self-help book for ducks
a mosquito with my name on it
the smell of a wet dog
an escalator to nowhere
a paper-thin alibi
a marching band in a small kitchen
the high score from 1987
the forbidden second dessert
a volcano made of baking soda
being outsmarted by a doorknob
a pair of binoculars and too much free time
an egg salad sandwich in a hot car
a duck with a tiny briefcase
butter, just butter
a very loud secret
a nap that changed everything
the last clean fork
a ghost who only wants to talk about real estate
my evil twin, Gary
a goose in witness protection
`);
export const DIRTY_P = list(`
What killed the mood?
What's that buzzing sound in my carry-on?
My safe word is ___.
I haven't been this turned on since ___.
Swipe right if you're into ___.
Things got weird at the hot tub party after ___.
The couple next door is really into ___.
Dear dirty magazine: I never thought I'd be writing to you about ___.
What did HR call me in for this time?
The bachelorette party was banned from the hotel for ___.
My ex got the house. I got ___.
What's in the bedside drawer?
Honey, I love you, but I can't keep pretending to enjoy ___.
The doctor held up the X-ray and sighed. "How did you get ___ up there?"
Netflix and ___.
What happens in the sauna stays in the sauna, except ___.
The stripper's stage name was "___".
My dating profile lists my height, my job and ___.
Nothing gets the smell of ___ out of a rental car.
I woke up hungover next to ___.
The swingers' club has one rule: no ___.
Tonight on "Naked and Regretting It": ___.
He's hung like ___.
What's the real reason I'm no longer allowed at the drive-in?
It's not cheating if it's ___.
The priest listened quietly, then asked me to repeat the part about ___.
My browser history is 10% recipes and 90% ___.
She whispered in my ear, "I want ___."
Size doesn't matter, unless we're talking about ___.
The morning after, all I found was my left shoe and ___.
What gave the whole camping trip pink eye?
Sex would be so much better with ___.
What's my kink?
The nurse has seen a lot of things, but never ___.
I spent my entire bonus on ___.
Buy me dinner first, then we'll talk about ___.
Our wedding night was ruined by ___.
The bouncer took one look at ___ and let us in for free.
My roommate walked in on ___.
The massage was relaxing until ___.
What ended the threesome early?
That's not a banana in my pocket. It's ___.
My Tinder date showed up with ___.
Nobody warned me that turning forty would mean ___.
What did I drunk-order at 3 a.m.?
The walk of shame is worse when you're carrying ___.
I faked it because of ___.
The nudist beach has a strict policy on ___.
The edible kicked in during ___.
What's the least sexy thing to say in bed?
What did Grandma's estate sale turn up?
Our couples therapist now needs therapy because of ___.
I'm not saying I'm easy, but all it takes is ___.
Shots! Shots! Shots! ___!
The hotel charged us extra for ___.
Foreplay, as described by my husband: ___.
Foreplay, as described by my wife: ___.
Best before midnight, regrettable by morning: ___.
The proctologist's Christmas card featured ___.
This lube is made from 100% natural ___.
Vegas: come for the slots, stay for ___.
What do librarians get up to on a Friday night?
The office affair was exposed by ___.
My lawyer has asked me to stop discussing ___.
The adult store clerk recommended ___.
Why am I sticky?
My mouth says no, but my body says ___.
The sex tape got two stars. "Too much ___."
What's worse than a hangover?
Let's put the "fun" in "funeral" with ___.
The last text I sent before my phone died was about ___.
Twenty bucks gets you ___. Fifty gets you ___.
My OnlyFans is mostly ___.
Go home, you're ___.
The groom's vows took a turn when he mentioned ___.
Bad news: the tests came back positive for ___.
Would you still love me if I had ___?
Best sex I ever had. Shame about ___.
The strip club buffet was mostly ___.
What did we find when we moved the couch?
The honeymoon suite came with champagne, rose petals and ___.
Hot singles in your area are looking for ___.
All I want for Christmas is ___ and a designated driver.
It started with ___. It ended with ___ and a court date.
One night of ___ led to nine months of ___.
Fifty shades of ___, starring ___.
Marriage is 20% ___ and 80% ___.
My two moods: ___ and ___.
Role play tonight: you be ___, I'll be ___.
I used to be into ___. Then I discovered ___.
Tequila turned ___ into ___.
Too much ___, not enough ___. One star.
`);
export const DIRTY_A = list(`
a vibrator with low battery
a dick drawn on the boss's windshield
sexting the wrong Dave
a butt dial to my mother-in-law
the walk of shame in ski boots
an unfortunate boner
drunk me
a threesome with poor communication
nipple tassels
a used waterbed
the forbidden drawer
pegging, explained badly
a lap dance from someone's uncle
warm lube
dry humping a parking meter
a fart that turned out not to be a fart
whiskey dick
a strip poker game with no winners
crabs, and not the buttery kind
a hickey shaped like Saskatchewan
licking the wrong frog
crying during sex
high-fiving during sex
a dildo in a toolbox
the sound of balls slapping linoleum
going down in an elevator
a naked man with a clipboard
swamp ass
two consenting mascots
leather pants in August
a glory hole with a suggestion box
a penis-shaped cake for the wrong party
the horniest man in the seniors' home
faking an orgasm to end a meeting
a bachelor party with a PowerPoint
underboob sweat
a sex swing installed by the lowest bidder
an accidental nude in the family group chat
making eye contact at the urinal
tequila and no supervision
a very thorough pat-down
a one-night stand with a loyalty card
morning breath and morning wood
a bondage kit with missing pieces
getting stuck in the handcuffs
an erotic poem about ham
pubes in the soap
a stripper with a head cold
the good weed
doing it doggy style while the dog watches
a mile-high club membership card
a mysterious rash
sideboob
the wrong hole
a crotchless onesie
dirty talk in a customer service voice
a cougar with a time-share
a safe word nobody can pronounce
wine from a box, straight from the tap
a moan that sounded like a goose
whipped cream and a tarp
a bidet on full blast
six drunk accountants in a hot tub
grinding to polka
an ass that won't quit but should
a poorly timed "daddy"
my ex's new boyfriend's abs
a fluffer with stage fright
a phone sex operator with hiccups
teabagging a statue
motorboating
a naked yoga class with bad ventilation
a condom from 2009
sitting bare-assed on a glass table
a sneeze at the worst possible moment
the full monty at the wrong funeral
big dick energy in a small dick car
a burrito in one hand and my dignity in the other
eating ass and the bravery it takes
puking in a designer purse
an orgy with assigned seating
the clap, but not applause
a taint tattoo
a spanking from a disappointed librarian
beer goggles
a merkin in the wind
dating for the free appetizers
my browser history, read aloud
a sexy lumberjack with a dull axe
cranberry juice and a lie
shaving somewhere I can't see
a tramp stamp of a stamp
a nude beach in Thunder Bay
a hand job with cold hands
an erection lasting more than four hours
premature celebration
silicone, everywhere
a booty call from the landlord
vodka in a water bottle
a very small thong on a very large man
getting caught with my pants down
a foot fetish at a shoe store
one ball hanging out of the shorts
the drunk aunt at the wedding
a bouncy castle full of divorced dads
putting it in dry
a mechanical bull with a grudge
karaoke with my pants off
a dominatrix on her lunch break
furry convention lost-and-found
diarrhea in a wetsuit
sexy nurse costume, size: Doug
a naked mud wrestle for custody of the cat
an anal probe with great reviews
a hungover clown with an erection
horny on main
a lubed-up pig at the county fair
my hall pass turning up
a wank in the witness stand
friends with benefits but no dental
chlamydia, the souvenir
a hot plumber who's really just here for the sink
a titty calendar in the break room
skinny-dipping in February
the smell of an adult theatre
a prostate exam with small talk
two bottles of wine and the neighbour's trampoline
regret in the shape of a tattoo
a blow-up doll with commitment issues
finishing first in everything
a hand on the thigh under the conference table
one regrettable threesome and one great sandwich
a dirty martini and a dirtier mind
bare ass on a frozen toilet seat
a sex playlist with ads
a naked man on a snowmobile
a stranger's underwear in my laundry
sloppy seconds of lasagna
going commando at a wedding
a mooning at sixty kilometres an hour
a well-hung chandelier
an edible for each hour of the wedding
sex on a beach, sand included
a cock ring lost at the pool
nudes, but make it tasteful
the horse tranquilizer of cocktails
a sugar daddy with coupons
a cheap raincoat and nothing under it
leather gear from a garage sale
the world's most awkward gangbang
drunk texting my dentist
my O face
throwing up in my own hat
the bush of the seventies
a cucumber with a backstory
wearing assless chaps to the bank
pole dancing on a bus
an all-you-can-eat strip club
a love letter written on a coaster
a queef in yoga class
getting frisky in the canned goods aisle
a screaming orgasm, the drink
the reverse cowgirl injury
a divorce party with fireworks
banging on the washing machine
sexual tension with a barista
three shots of something blue
an orgasm so loud the neighbours clapped
one very specific fetish involving soup
a naked selfie with the dog in the background
a hot dad at the hardware store
ass-less, joyless, on time
a pantsless video call
buying lube and a single banana
my third-favourite sex position
a wet T-shirt contest nobody asked for
getting lucky, then getting antibiotics
an erotic massage from a man named Gord
sucking at golf and sucking in general
a very satisfied goose
bringing a vibrator through airport security
a bong shaped like the prime minister of nowhere
shagging in a tent with a broken zipper
the hangover shits
a sexy voice wasted on bingo calls
a penis with a birthmark shaped like Newfoundland
nine inches of snow and four inches of Gary
an exotic dancer named Brenda
doing it with the socks on
all holes, no refunds
blue balls in a cold climate
boobs, honestly just boobs
a stiff one after work
a drunk magician and his cousin
humping the furniture
a hairy back in a halter top
sex in a canoe, badly
a perfectly good ass gone to waste
bringing up my ex mid-thrust
whatever Kevin from accounting is into
`);
