# Content guide for hospital staff

This guide explains how to keep the patient info desk up to date. You only need a computer with a
web browser. Changes appear on patients' phones within about a minute.

**Open the admin:** go to `https://<your-site>/admin` and log in with your email and password.
Ask your super admin for an account if you don't have one.

**Writing for patients:** patients read on small phones, often with low literacy.

- Write in simple Hinglish (Hindi in English letters), e.g. "Registration counter pe jaayein".
- Keep each text to 1–2 short lines. Use room numbers and landmarks people can see.
- Always choose a pictogram. Many patients will follow the picture, not the words.

---

## Daily tasks

### Mark a doctor on leave today

1. Open **Dashboard**.
2. Find the doctor under "Doctors today" and click **Mark on leave today**.

Patients now see "Aaj chhutti pe" for that doctor until midnight.

### Leave for several days

1. Open **Doctor leave** → **+ Add**.
2. Choose the doctor, the first and last day (both days count), and click **Save**.

### Show or hide a notice

On the **Dashboard**, click **Hide** or **Show** next to the notice. To write a new one: **Notices**
→ **+ Add**, type the text, optionally choose "Show from / until" dates, and **Save**.

---

## Doctors

### Add a doctor

1. **Doctors** → **+ Add**.
2. Fill in the name, specialization in Hinglish (e.g. "Bachchon ke doctor"), department and OPD room.
3. Under **OPD days and times**, click **+ Add OPD day** for each day the doctor sits, with start and
   end time. A doctor with two sessions on one day gets two rows for that day.
4. Optionally add a photo (it is resized automatically) and the fee.
5. Click **Save**.

"Available today" in the patient app means: the doctor is active, has an OPD day today and is not on
leave. Untick **Active** when a doctor leaves the hospital (don't delete them if you may need the
history).

---

## The patient journey (step by step guide)

Open **Journey editor**. The "Naya marij" journey is shown. Reusable parts (ABHA creation, Scan &
Share, Payment) are **modules**; choose them in the **Flow** list to edit them.

Each card is one screen on the patient's phone:

- **Step:** text plus an "Aage badhein" (next) button.
- **Question:** answer buttons such as Haan / Nahi. Give "Haan" the tone _Yes (green)_ and "Nahi"
  _No (red)_; patients also see a ✓ or ✕ icon, never colour alone.
- **Run a module:** runs a module, then continues with the next screen.
- **End:** the last screen.

### Edit a step

1. Find the card, change the **Title** and, under "Text, place, photo, audio and links", the
   **Text**.
2. Under **Where to go**, pick the room. The patient then sees the room, the map and the route.
3. Optionally add a **photo** of the counter, or an **audio** recording (mp3, under 5 MB) for the
   "Sunein" button. Record in a quiet room and read the text slowly.
4. Click **Save flow** at the bottom.

If something would break the journey (a question with only one answer, a step with no next step, a
screen patients can never leave), a yellow box explains the problem and **Save flow** stays disabled
until you fix it.

Click **Preview as patient** on a card to open that screen on the patient site (it shows the last
saved version).

### Add a step

Click **+ Add step**, fill it in, then set its **Next**. Change the previous step's **Next** so it
points to your new step. Use **Up / Down** to keep the list in a readable order.

### Words that are filled in automatically

`{scanShareApps}` and `{phrApps}` in a text are replaced with the app names from **Hospital
settings** (for example "Aarogya Setu"). If the hospital starts supporting another app, change it
there once.

---

## Maps

Prepare the floor plan first: see [floor-plans.md](floor-plans.md).

### Upload a floor plan

1. **Map editor** → choose the floor at the top.
2. Under **Floor plan image**, choose the PNG/JPG file. It is resized automatically.

If you replace a plan with a sharper copy of the same drawing, the pins stay in place. If the
drawing itself changed, check the pins again.

### Place or move pins

1. **Map editor** → **Pins**.
2. Click **Place** (or **Move**) next to a room, then click on the map where its door is.
3. You can also drag a pin. Changes are saved immediately.

Rooms without a pin still show their room number and floor to patients.

### Draw a route

Routes are the coloured lines shown in "Kahan jaana hai". Draw the routes patients need most, such
as from the main entrance to every counter and OPD, and between steps of the journey (Registration
→ X-ray, X-ray → Pharmacy).

1. **Map editor** → **Routes** → **+ New route**.
2. Choose **From** and **To**.
3. Click the line tool on the map (top left). Click at the start room, then at each corner of the
   corridor, then at the destination; click that last point again (or **Finish**) to end the line.
4. If the route changes floor, choose the next floor at the top and draw that part too. Pick
   **via lift / stairs / ramp** for it, and untick **Wheelchair friendly** if it uses stairs.
5. Write the **directions in words** with landmarks: "Gate se andar aakar baayein mudein. Pharmacy
   ke baad daayein haath pe X-ray."
6. **Save route**. To change a route later, click **Edit**, drag the points and save.

**Walk every route yourself** with the phone in your hand before printing QR codes.

---

## QR codes

**QR codes** page:

- **"You are here" codes** go on walls and doors (main gate, registration, OPD corridor, …).
  Scanning one makes routes start from that place.
- **Journey step codes** go at counters. For example, the "Kya doctor ne test karwane ko kaha hai?" code at
  the doctor's door opens the journey right at that question.

Tick the codes you need and click **Print**. Choose "Save as PDF" to get a PDF. Print at least 6 cm
wide, laminate them, and test-scan each one with a cheap phone before putting it up.

QR codes contain the website address. Print them only after the site has its final address
(https).

---

## Rooms, facilities and departments

- **Rooms & places:** every room. Untick **Show to patients** for staff-only rooms (stores, offices).
  The QR code id (for example `room-22`) is used in "you are here" codes; don't change it after
  printing.
- **Facilities:** what patients look for, grouped by category (Emergency, Jaanch, Dawai, …). Link
  each one to its room.
- **Departments:** one per OPD; link it to the OPD room.

## Hospital settings (super admins)

Name, logo, the line under the name, brand colour, emergency number (the red button), other phone
numbers, OPD timings, visiting hours, address, which sections patients see, app names, and every
label of the patient app (leave a label empty to keep the default). Use only logos the hospital is
authorised to use.

## Users and the audit log

**Users** (super admins): add an account per person, with role **Editor** (content) or **Super
admin** (also settings and users). Don't share accounts. Untick **Active** when someone leaves.

**Audit log:** every change, with who made it and when. Click **Show** for the before/after details.
