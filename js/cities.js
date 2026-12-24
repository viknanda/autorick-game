// The cities: how each one drives, who you meet and what people shout. No graphics in here.
// How each city looks is in looks.js.
import { RIDERS } from './riders.js';

// What makes the roads of one city different. A city only lists what it changes.
const RULES = {
  cruise: 0, // metres per second on top of the usual cruising speed
  gap: 1, // space between vehicles: less than 1 is a jam
  mix: ['taxi', 'taxi', 'car', 'auto', 'scooter', 'scooter'],
  big: ['bus', 'truck'],
  bigShare: 0.38, // how many vehicles in the outer lanes are big ones
  cows: 1,
  shaves: 1, // what a close shave pays
  trams: 0, // chance that a row of traffic is a tram on its rails in the middle lane
  fog: false, // the night brings fog instead of rain
};

export const CITIES = [
  {
    id: 'mumbai',
    name: 'Mumbai',
    own: ['mr', 'मुंबई'], // the name in its own script
    twist: 'Sea Link and monsoon rain',
    nights: 'Monsoon night',
    rules: {},
    words: { shaves: ['Close shave!', 'Lai bhaari!', 'Ek number!', 'Jhakaas!'], near: 'Thodkyat vachlo!', toss: ['Bajula vha!', 'Side dya!', 'Dhishoom!'], crash: ['Dhadaam!', 'Aai ga!', 'Arre deva!'], go: 'Chala!' },
    // Marathi, like the rest of Mumbai. Names, destinations and hails are the ones in riders.js.
    riders: {
      meena: { say: { turbo: 'Arre wa, like the fast local!', horn: 'Vajva! Make them move!', shave: 'Arre wa, smooth!', crash: 'Arre deva! My tiffin!' } },
      dadi: { say: { turbo: 'Bala! Is this a rocket?!', shave: 'Bala! My modaks!', hurry: 'The modaks are getting cold.', late: 'Cold modaks. What a day.', paid: 'Shabbas! Take one modak.' } },
      rohan: { say: { horn: 'Vajva, vajva!', paid: 'Better than the film, bhau!' } },
      groom: { say: { turbo: 'Fly, bhau, fly!', crash: 'Not the pheta!' } },
    },
  },
  {
    id: 'delhi',
    name: 'Delhi',
    own: ['hi', 'दिल्ली'], // the name in its own script
    twist: 'India Gate, cows and thick fog',
    nights: 'Foggy night',
    rules: { fog: true, cows: 1.6, mix: ['taxi', 'car', 'car', 'auto', 'scooter', 'cycle'] },
    words: { shaves: ['Close shave!', 'Kya baat hai!', 'Oye hoye!', 'Balle balle!'], near: 'Baal baal bache!', toss: ['Hatt ja bhai!', 'Side please!', 'Dhishoom!'], crash: ['Dhadaam!', 'Arre bhai!', 'Baap re!'], go: 'Chalo!' },
    riders: {
      meena: { name: 'Pinky Aunty', to: 'Chandni Chowk', hail: 'Bhaiya, Chandni Chowk! The sale has started!', say: { turbo: 'Oye hoye, faster than the metro!', splash: 'My new suit! Oh, what fun!', horn: 'Haan! Make them move!', shave: 'Arre wah, smooth!', crash: 'Hai Rabba! My shopping!', hurry: 'The good lehengas will be gone!', late: 'Only the ugly ones are left...', paid: 'Made it! Keep the change.' } },
      dadi: { name: 'Biji', to: 'Lodhi Garden', hail: 'Slowly, puttar. I am carrying gajar halwa.', say: { turbo: 'Puttar! Is this a rocket?!', shave: 'Puttar! My gajar halwa!', hurry: 'The halwa is getting cold.', late: 'Cold halwa. What a day.', paid: 'Good boy. Take some halwa.' } },
      rohan: { name: 'Kabir', to: 'Connaught Place', hail: 'Bhai, full speed! My date is waiting!', say: { horn: 'Bajao, bajao!', hurry: 'She has ordered without me!', late: 'She ate all the momos.', paid: 'Bhai, you are invited to the wedding!' } },
      uncle: { name: 'Verma Uncle', to: 'the Secretariat', hail: 'Do you know who I am? Meter only. No honking.', say: { hurry: 'The file is waiting for my signature.', late: 'Tea break. Come back Monday.' } },
      groom: { name: 'Lucky the Groom', to: 'Chhatarpur Farmhouse', hail: 'My own baraat left without me! Chalo!', say: { turbo: 'Fly, bhai, fly!', horn: 'Like a baraat band!', crash: 'Not the sherwani!' } },
      star: { name: 'Bunty Singh', to: 'India Gate', hail: 'India Gate. My fans are waiting.', say: { hurry: 'My followers want a live video!', late: 'They followed somebody else.', paid: 'Selfie? No? Okay.' } },
    },
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    own: ['kn', 'ಬೆಂಗಳೂರು'], // the name in its own script
    twist: 'Traffic jams: close shaves pay more',
    nights: 'Rainy night',
    rules: { cruise: -1.5, gap: 0.84, shaves: 1.6, cows: 0.7, bigShare: 0.3, mix: ['car', 'car', 'taxi', 'auto', 'scooter', 'scooter', 'scooter'] },
    words: { shaves: ['Close shave!', 'Sakkath!', 'Super, guru!', 'Bombaat!'], near: 'Just miss!', toss: ['Side bidi!', 'Side please!', 'Dhishoom!'], crash: ['Dhadaam!', 'Ayyo!', 'Ayyo, guru!'], go: 'Hogona!' },
    riders: {
      meena: { name: 'Lakshmi Akka', to: 'KR Market', hail: 'Auto! KR Market! Honk if you have to!', say: { turbo: 'Ayyo, like a rocket from ISRO!', splash: 'My saree! Oh, what fun!', horn: 'Houdu! Make them move!', crash: 'Ayyo! My jasmine!', hurry: 'The fresh flowers will be gone!', late: 'Only plastic flowers now...', paid: 'Made it! Keep the change.' } },
      dadi: { name: 'Ajji', to: 'Lalbagh', hail: 'Slowly, magu. I am carrying Mysore pak.', say: { turbo: 'Magu! Is this a rocket?!', shave: 'Magu! My Mysore pak!', hurry: 'The Mysore pak is melting.', late: 'Melted. What a day.', paid: 'Good boy. Take one Mysore pak.' } },
      rohan: { name: 'Karthik', to: 'Tech Park', hail: 'Guru, full speed! I am late for stand-up!', say: { hurry: 'They are asking for my update!', late: 'My update: I was in an auto.', paid: 'Five stars. Ship it!' } },
      uncle: { name: 'Murthy Uncle', to: 'Vidhana Soudha', hail: 'Meter only. One and a half? Never. No honking.', say: { hurry: 'My token number is next.', late: 'Token expired. Come back Monday.' } },
      groom: { name: 'Manju the Groom', to: 'Palace Grounds', hail: 'I am late for my own wedding! Come, come!' },
      star: { name: 'Dancing Ravi', to: 'MG Road', hail: 'MG Road. Yes, it is really me.' },
    },
  },
  {
    id: 'chennai',
    name: 'Chennai',
    own: ['ta', 'சென்னை'], // the name in its own script
    twist: 'Marina Beach and fast, open roads',
    nights: 'Rainy night',
    rules: { cruise: 2, gap: 1.08, shaves: 1.2, bigShare: 0.55, big: ['bus', 'bus', 'truck'] },
    words: { shaves: ['Close shave!', 'Semma!', 'Super, thala!', 'Mass!'], near: 'Just miss!', toss: ['Vazhi vidu!', 'Side please!', 'Dhishoom!'], crash: ['Dhadaam!', 'Aiyo!', 'Aiyaiyo!'], go: 'Polaama!' },
    riders: {
      meena: { name: 'Selvi Akka', to: 'T Nagar', hail: 'Auto! T Nagar! Honk if you have to!', say: { turbo: 'Aiyo, like the Shatabdi!', splash: 'My saree! Oh, what fun!', horn: 'Aama! Make them move!', crash: 'Aiyo! My silk sarees!', hurry: 'The silk sale is closing!', late: 'Sold out. All of it...', paid: 'Made it! Keep the change.' } },
      dadi: { name: 'Paati', to: 'Mylapore Temple', hail: 'Slowly, kanna. I am carrying murukku.', say: { turbo: 'Kanna! Is this a rocket?!', shave: 'Kanna! My murukku!', hurry: 'The pooja is starting.', late: 'I missed the pooja. What a day.', paid: 'Good boy. Take one murukku.', crash: 'Broken murukku! I will tell your mother!' } },
      rohan: { name: 'Vicky', to: 'the cricket stadium', hail: 'Boss, full speed! The match has started!', say: { hurry: 'I can hear the whistles!', late: 'All out already?!', paid: 'Semma match, boss!' } },
      uncle: { name: 'Raman Uncle', to: 'Music Academy', hail: 'Go by the meter. And please, no noise.', say: { hurry: 'The violin is already tuning.', late: 'Doors closed. Silence, please.' } },
      groom: { name: 'Bala the Groom', to: 'Kalyana Mandapam', hail: 'I am late for my own wedding! Seekiram!', say: { horn: 'Like a nadaswaram band!' } },
      star: { name: 'Superstar Kumaran', to: 'Kodambakkam Studio', hail: 'The studio. Yes, it is really me.' },
    },
  },
  {
    id: 'kolkata',
    name: 'Kolkata',
    own: ['bn', 'কলকাতা'], // the name in its own script
    twist: 'Howrah Bridge and stubborn trams',
    nights: 'Rainy night',
    rules: { cruise: -0.5, trams: 0.16, shaves: 1.2, bigShare: 0.3, mix: ['taxi', 'taxi', 'taxi', 'car', 'auto', 'scooter', 'cycle'] },
    words: { shaves: ['Close shave!', 'Darun!', 'Khub bhalo!', 'Fatafati!'], near: 'Ektur jonno!', toss: ['Shoro shoro!', 'Side please!', 'Dhishoom!'], crash: ['Dhadaam!', 'Eki re!', 'Dhurr!'], go: 'Cholo!' },
    riders: {
      meena: { name: 'Mishti Di', to: 'Howrah Station', hail: 'Dada, Howrah station! Honk if you have to!', say: { turbo: 'Darun! Faster than the tram!', splash: 'My saree! Oh, what fun!', crash: 'Eki! My sandesh!', hurry: 'I can hear the train!', late: 'There goes my train...', paid: 'Made it! Keep the change.' } },
      dadi: { name: 'Thakuma', to: 'Kalighat', hail: 'Slowly, shona. I am carrying rosogolla.', say: { turbo: 'Shona! Is this a rocket?!', shave: 'Shona! My rosogolla!', hurry: 'The syrup is leaking!', late: 'No syrup left. What a day.', paid: 'Good boy. Take one rosogolla.' } },
      rohan: { name: 'Bapi', to: 'Salt Lake Stadium', hail: 'Dada, full speed! The derby has started!', say: { hurry: 'I can hear them singing!', late: 'I missed every goal.', paid: 'Goooal! Best driver, dada!' } },
      uncle: { name: 'Ghosh Babu', to: 'the Coffee House', hail: 'Meter only. And no honking, I am thinking.', say: { hurry: 'They have started the debate.', late: 'They agreed on something. Without me.', paid: 'Exact change. Very well.' } },
      groom: { name: 'Babai the Groom', to: 'Biye Bari', hail: 'I am late for my own wedding! Cholo!' },
      star: { name: 'Montu Kumar', to: 'Tollygunge Studio', hail: 'The studio. Yes, it is really me.' },
    },
  },
].map((c) => ({
  ...c,
  rules: { ...RULES, ...c.rules },
  riders: RIDERS.map((r) => ({ ...r, ...c.riders[r.id], say: { ...r.say, ...c.riders[r.id]?.say } })),
}));
export const cityById = (id) => CITIES.find((c) => c.id === id) || CITIES[0];
