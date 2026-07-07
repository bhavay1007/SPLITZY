1.   Splitzy – Shared Subscription Management

Splitzy is a subscription‑sharing platform that helps groups of friends or micro-communities split the cost of services like Netflix, Spotify, YouTube Premium and similar plans.  Regular users get a guided flow to discover a group, join a free seat, pay their share, and keep track of their savings.  Admins oversee everything from a dedicated admin console where they can track revenue, drill into user behaviour, and react quickly when payments fail or a group fills up.

---

2. What’s the point of the site?

| Audience | Pain Point | How Splitzy helps |
|----------|------------|-------------------|
| Everyday users | Subscriptions are expensive when paid alone | Join an existing group, pay only a fraction of the fee, and let Splitzy handle reminders and payment capture |
| Group owners | Managing seats manually is a headache | Invite members, track payment status, automatically move full groups into active billing cycles |
| Platform admins | Need visibility across all groups and revenue | Real-time dashboards, group/member management, ban controls, and analytics |

In short: Splitzy keeps shared subscriptions organised so everyone remembers to pay on time and admins have the tools to keep the marketplace healthy.

---

3. Core Functionality

##  Authentication & Roles
- Username/password sign-in, plus Google and GitHub OAuth.
- Phone verification workflow with Twilio (optional but fully wired).
- Role-based access: regular users land on their personal dashboard; admins can reach the `/admin` suite.

##  User Experience
- Guided landing pages describing how Splitzy works and highlighting savings.
- **User dashboard** with:
  - Live cards for active groups, monthly savings, subscription count, and the next payment due.
  - “Your Groups” list showing membership counts, monthly seat price, and current status.
  - Alerts when a payment is due or the phone number still needs verification.
- Joining a group automatically tracks payment attempts and the associated Razorpay order.
- **Primary buttons for users**
  - `Join Group` (dashboard) – Opens the join flow; if the phone is not verified we show the verification modal first.
  - `Verify Phone Now` / `Add Phone Number` – Visible inside the verification warning dialog.
  - `Pay Now` (notifications) – Takes the user to the Razorpay payment page that was generated for them.
  - `Leave Group` (groups page) – Removes the user from a pending/awaiting group.
  - `View Details` (groups page) – Shows membership info, payment status, and the plan snapshot.

##  Admin Experience
- **Admin dashboard** showing:
  - Total users, active groups, today’s revenue, user savings, and groups filled today.
  - Latest sign-ups, active groups that still need attention, and platform-wide metrics (total groups created, active subscriptions, completed/awaiting groups, average group size).
- **Admin management tools**:
  - **Users** – Search, view savings/spend, ban/unban (banning removes them from every group and logs the reason).
  - **Groups** – Create new cohorts, activate filled groups, cancel or reopen groups, and review each member’s payment status.
  - **Memberships** – Reassign members between groups, mark payments as paid or failed, detach members manually.
  - **Search** – Global search across users and groups using ID, email, username, or service name.

4. Admin Buttons / Actions

| View | Action | What it does |
|------|--------|--------------|
| Dashboard → Quick Actions | `Search`, `Manage Groups`, `Manage Users`, `View Analytics`, `View Site` | One-click navigation to the management tools |
| Active Groups list | `View All Groups` | Opens `/admin/groups` |
| Active Groups card button | `View` (eye icon) | Presents group details, metrics, and member list |
| Active Groups list | `Activate` (shield icon) | Marks the group as active once all seats paid |
| Active Groups list | `Cancel` (X icon) | Cancels the group and detaches members |
| Groups table | `View Group` | Opens group detail dialog with member entries |
| Groups table | `Activate`, `Cancel` | Same as dashboard quick actions but per row |
| Groups detail dialog | `Remove` (per member) | Detaches the member, updates their membership, refreshes plan counts |
| Users table | `Ban User` / `Unban User` | Toggles ban status. Banning removes the user from every group, logs the ban reason, and blocks future logins with a visible message |
| Users table | `View Profile` | Takes the admin to the filtered users page |
| User detail dialog | `View User` | Same redirect as the table button |
| Memberships page | `Update` / `Detach` buttons | Change status or remove the membership from a group |

5. What happens when an admin bans a user?

1. Admin clicks `Ban User` and optionally supplies a reason.
2. All of the user’s memberships are marked `cancelled` and removed from their groups.
3. Each affected plan has its member counts recalculated and group status refreshed.
4. The ban record (reason + list of groups) is stored in `user.banHistory`.
5. On the next login attempt the user sees a “You are banned” message that includes the stored reason and is blocked from accessing the app until the admin clicks `Unban User`.

6.  Payments & Notifications
- Razorpay integration handles order creation, payment confirmation, and webhook verification.
- Members receive in-app payment alerts (and SMS when Twilio credentials are provided).
- When every seat in a group pays, the group is marked as “awaiting activation” until an admin gives it the final “active” stamp.

---

7. Project Structure Snapshot

- `app/` – All Next.js routes (user pages, admin pages, API handlers).
- `components/` – Reusable building blocks (cards, dialogs, notification banners).
- `models/` – Mongoose schemas for `User`, `Group`, `Plan`, and `PlanMembership`.
- `lib/` – MongoDB connection helper, payment utilities, Twilio hooks, and admin helper functions.
- `app/api/` – REST endpoints for authentication, admin CRUD operations, payment handling, phone verification, etc.

---

8. Pre-requisite Software

Install these before working with Splitzy:

- **Node.js 18+** (includes npm)
- **MongoDB** (local standalone or a hosted cluster such as MongoDB Atlas)
- **Git** (to clone the repository)
- Recommended tools: a REST client (Hoppscotch/Postman) and a MongoDB GUI (Compass, Atlas UI).
- Optional but useful:
  - Razorpay sandbox keys for testing payments
  - Twilio account credentials if you want to test real SMS messages (not required for dev mode)

---

9. Running Splitzy Locally & Database Setup

1. **Install dependencies & start the dev server**
   ```bash
   npm install
   npm run dev
   ```
2. **Configure your environment variables**
   ```
   MONGODB_URI=mongodb://localhost:27017/project
   NEXTAUTH_SECRET=any_random_string
   RAZORPAY_KEY_ID=...
   RAZORPAY_KEY_SECRET=...
   # Optional Twilio configuration
   TWILIO_ACCOUNT_SID=...
   TWILIO_AUTH_TOKEN=...
   TWILIO_PHONE_NUMBER=...
   ```
3. **Database creation**
   - By default the code falls back to `mongodb://localhost:27017/project`. Create a database named `project` (or change `MONGODB_URI` above to point at a different database).
   - Collections are generated automatically the first time you run the app, but you can pre-create them if you prefer:
     - `users`
     - `plans`
     - `planmemberships`
     - `groups`
   - Each user document supports the following fields (see `models/User.ts` for the full schema):
     ```json
     {
       "name": "Jane Doe",
       "username": "jane",
       "email": "jane@example.com",
       "password": "<hashed>",
       "role": "user",
       "phone": "+15551234567",
       "phoneVerified": false,
       "isVerified": false,
       "banned": false,
       "banHistory": []
     }
     ```
   - Plans include pricing snapshots:
     ```json
     {
       "service": "Netflix",
       "type": "Premium",
       "originalPrice": 15.99,
       "groupPrice": 4.99,
       "maxMembers": 4,
       "currentMembers": 0,
       "logo": "/icons/netflix.svg"
     }
     ```
   - Groups are created automatically when plans fill up, but you can seed them manually with:
     ```json
     {
       "plan": ObjectId("..."),
       "planSnapshot": {
         "service": "Netflix",
         "type": "Premium",
         "originalPrice": 15.99,
         "groupPrice": 4.99,
         "maxMembers": 4,
         "logo": "/icons/netflix.svg"
       },
       "status": "pending_payment",
       "cycle": 1,
       "members": []
     }
     ```
   - `planmemberships` tie users to plans/groups and store payment state.
4. **Populate baseline data (optional but recommended)**
   - Use the scripts in `scripts/`:
     - `node scripts/seed-plans.js` populates the `plans` collection with the plans the UI expects.
     - `node scripts/create-admin.js` creates a sample admin account (useful in addition to the founder credentials).
   - You can also run any custom seed script that inserts documents using the schema examples above.
5. **Create admin users**
   - Either run the `scripts/create-admin.js` helper or update a user’s `role` field to `admin` directly in MongoDB.

---

10. Step-by-Step Execution Checklist

1. Clone the repository and install dependencies.
2. Configure `.env.local` with MongoDB, NextAuth, and Razorpay/Twilio keys.
3. Start MongoDB (local instance or ensure your Atlas cluster is running).
4. Run `npm run dev` to start the Next.js dev server.
5. (Optional) Seed plans and create admin accounts using the scripts in `scripts/`.
6. Open `http://localhost:3000` for the public site or `http://localhost:3000/admin/login` for the admin portal.
7. Sign in with the credentials listed below and explore the dashboards.

---

11. Accounts & Credentials Used During Testing

- **Founder / Admin account** (built into the project)
  - Username: `dummy`
  - Password: `Dummy@123`
- **Seeded admin** (created by `node scripts/create-admin.js`)
  - Username: `admin`
  - Password: `Admin@123` (change inside the script if required)
- **Example regular user** (if you seed users manually)
  - Username: `user1`
  - Password: `User@123`
- When creating additional accounts, ensure passwords are hashed (the scripts handle hashing automatically).

---

12. Accessing the Admin Dashboard

1. Make sure the development server is running (`npm run dev`).
2. Visit the admin login screen: `http://localhost:3000/admin/login`.
3. Use the built-in founder credentials:
   - **Username**: `dummy`
   - **Password**: `Dummy@123`
4. After signing in you’ll be redirected to `http://localhost:3000/admin/dashboard`, where every card and table is populated from live MongoDB data (users, groups, revenue, savings, and more).

> The founder account is intentionally kept simple so new developers can explore the admin toolkit immediately. Change the password or create a new admin user before deploying to production.

---

13. Technology Stack

- **Framework**: Next.js 14+ (App Router) with TypeScript
- **Database**: MongoDB via Mongoose models
- **Authentication**: next-auth (credentials + OAuth providers)
- **UI**: Tailwind CSS, Radix UI, lucide-react icons
- **Payments**: Razorpay (order creation, capture, webhooks)
- **Notifications**: Optional Twilio SMS + in-app alert banners

---

14. Development Notes

- Dashboards (user & admin) always pull real data—no placeholder metrics are baked into the UI.
- Banning a user detaches them from groups, records the reason, and prevents a future login until the admin clears the ban.
- Payment webhooks and admin actions keep group status in sync: once every seat pays, the group flips into “awaiting activation” for the admin to review.
- This README is meant to be the concise source of truth; we removed a pile of out-of-date markdown docs to keep things tidy.

---

15. Ideas for Future Enhancements

- Public marketplace for open seats.
- Scheduled group auto-renewals.
- Email digest for upcoming payments and group status changes.
- Historical analytics charts (revenue, churn, seat utilisation).

---

16. IMPORTANT NOTE  

- We have used Twilio for number verification but there is one thing that for all numbers to get verified we have to buy its membership so instead of that we are providing otp on interface itself during dev mode as it membership is paid but Otp would work properly on one number with which twilio is logged in....
We have already told this during our evaluation 
We did number verification instead of email because an user can easily create many emails and verify them and may join many groups and make them hold but using number there is limitation for numbers which is good for this project

---

Thanks for checking out Splitzy! If you build something neat on top of it, we’d love to hear from you. 🎉


