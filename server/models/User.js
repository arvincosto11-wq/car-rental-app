import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  // 'consignor' IS A HOST. The word people read is host, everywhere:
  // every screen, every notification, every URL. The stored value stays
  // 'consignor' on purpose, and so do the identifiers, routes and models
  // built on it — consignorOnly, /api/consignments, the Consignment
  // collection.
  //
  // Renaming a role value means a migration across live accounts, with a
  // window where some say one thing and some the other and every guard in
  // the system has to accept both. Nobody reads it. The two names are not
  // a mess to clean up later; they are a boundary, and this is where it
  // sits: inside the database it is a consignor, outside it is a host.
  role: { type: String, enum: ['user', 'admin', 'consignor'], default: 'user' },
  image: { type: String, default: '' },
  imageFileId: { type: String, default: '' },
  // Set once at registration and never user-editable afterward (see PUT
  // /auth/me) — it has to match the birthdate on the user's own valid ID,
  // so letting them freely change it would defeat both the 18+ age check
  // at signup and identity verification against their uploaded ID.
  birthDate: { type: Date },
  phone: { type: String, default: '' },
  address: { type: String, default: '' },
  // The only identity document this system records is a driving licence,
  // and only as a number and a date.
  //
  // This used to hold scans of government IDs and driving licences, front
  // and back, plus a pending copy of each awaiting review. All of it is
  // gone. An ID photo is the raw material for opening accounts in somebody
  // else's name, and a student project on free hosting has no way to detect
  // a breach, let alone answer one. The least dangerous way to hold that
  // data is not to hold it.
  //
  // The valid ID went the same way as the photographs, and for the same
  // reason: a type and an expiry that somebody typed about their own papers
  // proved nothing, and asking for them at registration was friction in
  // exchange for a reminder nobody needed. Two valid IDs are checked at the
  // counter, against the person holding them. That was always the check
  // doing the work.
  //
  // What remains of the licence is its expiry, and only that. The number
  // went the way of the ID for the same reason: it identifies a person and a
  // date does not, and the card itself is read at the counter. The date is
  // here because the self-drive gate needs something to compare a trip
  // against, and because a renewal reminder is worth sending.
  licenseExpiry: { type: Date },
  licenseExpiryNotifiedAt: { type: Date },

  // Which state issued it, as a two-letter code.
  //
  // A US licence is issued by a state, not a country, and the state is
  // part of identifying the document: every state's card looks different,
  // and a counter checking one needs to know which card it is holding. It
  // also decides whether this is an out-of-state rental, which some
  // insurers price differently.
  //
  // Set by whoever had the card in their hand — the same rule as the
  // expiry, and for the same reason. A client typing it about their own
  // licence is a claim, not a check.
  //
  // Blank means an international or unrecorded licence, which is not a
  // refusal: it is read at the counter like any other.
  licenseState: { type: String, default: '', uppercase: true, trim: true, maxlength: 2 },
  emergencyContactName: { type: String, default: '' },
  emergencyContactNumber: { type: String, default: '' },
  // When the password was last changed, so Account Settings can say so.
  // Null means it has never been changed since the account was made, which
  // the screen says plainly rather than guessing a date.
  passwordChangedAt: { type: Date, default: null },
  isBlocked: { type: Boolean, default: false },
  // Why, and since when. A block used to be a bare yes/no, so a client who
  // could not book had no record saying what they had done — and the admin
  // who blocked them was the only person who knew. An owner's contract
  // hold has always carried its reason; this brings the two level.
  blockedAt: { type: Date, default: null },
  blockReason: { type: String, default: '' },

  // A vehicle owner whose contract is on hold.
  //
  // Not a deletion and not a block: they can still sign in, see their
  // vehicles and their history, and read why. What stops is the business —
  // no new vehicles, no new inspections, no asking for dates. Deleting
  // them instead would leave their name on every past booking of their
  // cars and make the records stop making sense.
  //
  // `at` being set is what suspended means; the reason is shown to them,
  // so it is written for them to read rather than as an internal note.
  suspension: {
    at: { type: Date, default: null },
    reason: { type: String, default: '' },
  },
  // Where a vehicle owner's share is sent, and the name the account is
  // registered to so it can be checked before the money leaves.
  //
  // Set by admin, not by the owner, and that is deliberate. Everything
  // about a consigned vehicle is already settled face to face — the
  // inspection, the papers, the daily rate — and this is the field that
  // decides where money goes. An owner editing it themselves means a
  // stolen password quietly redirects their payouts, with nobody the
  // wiser until the real owner asks where their money went. They see what
  // we hold and are told to ring if it is wrong, the same way a licence
  // expiry is set by whoever had the card in their hand.
  // Where a host's money is sent.
  //
  // DELIBERATELY NOT THE WHOLE ACCOUNT. A routing number and a full
  // account number are all anybody needs to pull money out of a US bank
  // account, and this system never sends a payment — admin does that in
  // their own bank, where they already have the details. Holding them here
  // would add nothing except a reason to steal this database. So we keep
  // only enough to tell one account from another and to check the name
  // before pressing send: the bank, the name on the account, and the last
  // four digits.
  payoutAccount: {
    bankName: { type: String, default: '' },
    accountName: { type: String, default: '' },
    last4: { type: String, default: '', maxlength: 4 },
  },

  // The Philippine deployment's GCash details, left where they are.
  //
  // Nothing writes this any more and no screen offers it. It stays because
  // the rows it belongs to are real history, and because deleting a field
  // is how you find out six months later what it was for.
  gcash: {
    number: { type: String, default: '' },
    name: { type: String, default: '' },
  },
  avgRating: { type: Number, default: 0 },
  ratingCount: { type: Number, default: 0 },
  favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Car' }],
  // Created by scripts/seedDemo.mjs, which fills an empty database so a
  // buyer sees a working business rather than empty screens. Marked so the
  // whole demo can be found and removed in one query before trading for
  // real. Nothing in the system reads it.
  demoSeed: { type: Boolean, default: false },
}, { timestamps: true });

export default mongoose.model('User', userSchema);