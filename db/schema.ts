import {sqliteTable,text,integer,index} from 'drizzle-orm/sqlite-core';
export const pilots=sqliteTable('pilots',{
 id:text('id').primaryKey(),
 nick:text('nick').notNull(),
 best:integer('best').notNull().default(-1),
 kills:integer('kills').notNull().default(0),
 accuracy:integer('accuracy').notNull().default(0),
 reached:integer('reached').notNull().default(0),
 ticket:text('ticket'),started:integer('started').notNull()
},t=>[index('ranking').on(t.best,t.reached)]);

// The multiplayer tables never use a solo leaderboard identifier.
export const rooms=sqliteTable("rooms",{
  code:text('code').primaryKey(), mode:text("mode").notNull(),
  turn:integer("turn").notNull().default(0),began:integer("began").notNull().default(0),
  mapId:integer("mapId").notNull().default(0),target:integer("target").notNull().default(0),
  difficulty:integer("difficulty").notNull().default(1),botTick:integer("botTick").notNull().default(0),botKey:text("botKey"),
  venue:integer("venue").notNull().default(0),
  seconds:integer("seconds").notNull().default(120),pool:integer("pool").notNull().default(0),
  supply:integer("supply").notNull().default(0),curve:integer("curve").notNull().default(0),
  wave:integer("wave").notNull().default(-1),collector:text("collector"),collected:integer("collected").notNull().default(0),
  pickKey:text("pickKey"),lastRule:text("lastRule"),
  ends:integer("ends").notNull().default(0),created:integer("created").notNull(),report:text('report')
},t=>[index("room_created").on(t.created)]);
export const seats=sqliteTable("seats",{
  pid:text("pid").primaryKey(), secret:text("secret").notNull().unique(),
  room:text("room").notNull().references(()=>rooms.code,{onDelete:"cascade"}),
  link:text("link").notNull(),nick:text("nick").notNull(),team:integer("team").notNull(),
  bot:integer("bot").notNull().default(0),brain:text("brain"),blade:integer("blade").notNull().default(0),
  emote:integer("emote").notNull().default(0),emoteAt:integer("emoteAt").notNull().default(0),
  noted:integer("noted").notNull().default(0),
  suit:integer("suit").notNull(),direct:integer("direct").notNull(),
  joined:integer("joined").notNull(),seen:integer("seen").notNull(),
  turn:integer("turn").notNull(),ready:integer("ready").notNull().default(0),
  seq:integer("seq").notNull().default(0),pose:text("pose"),ts:integer("ts").notNull().default(0),
  hp:integer("hp").notNull().default(100),born:integer("born").notNull().default(0),
  shield:integer("shield").notNull().default(0),kills:integer("kills").notNull().default(0),
  deaths:integer("deaths").notNull().default(0),damage:integer("damage").notNull().default(0),
  lastShot:integer("lastShot").notNull().default(0),bullet:integer("bullet").notNull().default(0),
  permit:text("permit"),landed:text("landed"),taken:integer("taken"),source:text("source"),wound:integer("wound").notNull().default(0),weapon:integer("weapon"),head:integer("head")
},t=>[index("seat_room").on(t.room,t.seen)]);
export const wires=sqliteTable("wires",{
  pair:text("pair").primaryKey(),sender:text("sender").notNull().references(()=>seats.pid,{onDelete:"cascade"}),
  recipient:text("recipient").notNull().references(()=>seats.pid,{onDelete:"cascade"}),
  offer:text("offer").notNull(),stamp:integer("stamp").notNull()
},t=>[index("mailbox").on(t.recipient,t.stamp)]);

// Daily aggregate for opt-in, closed-choice feedback. No player or room identifiers.
export const pulse=sqliteTable('pulse',{
  bucket:text('bucket').primaryKey(),day:integer('day').notNull(),topic:integer('topic').notNull(),
  votes:integer('votes').notNull().default(0)
},t=>[index("pulse_day").on(t.day)]);
