DAYS = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday"
]

TIME_SLOTS = [
    "09:00 - 10:00",
    "10:00 - 11:00",
    "11:00 - 12:00",
    "12:00 - 13:00",
    "14:00 - 15:00",
    "15:00 - 16:00",
    "16:00 - 17:00"
]


def faculty_is_available(faculty, day, slots, availability):
    """Check whether faculty is available for every required slot."""

    records = [
        item for item in availability
        if item["faculty_name"] == faculty
        and item["day"] == day
    ]

    available_slots = set()

    for record in records:
        available_slots.update(record["available_slots"])

    return all(slot in available_slots for slot in slots)


def generate_sessions(subjects):
    """Convert weekly subject hours into scheduling sessions."""

    sessions = []

    for subject in subjects:

        for hour in range(subject["lecture_hours"]):
            sessions.append({
                "subject": subject["subject_name"],
                "code": subject["subject_code"],
                "batch": subject["batch"],
                "faculty": subject["faculty"],
                "duration": 1,
                "room_type": "Classroom"
            })

        lab_hours = subject["lab_hours"]

        if lab_hours > 0:
            sessions.append({
                "subject": subject["subject_name"],
                "code": subject["subject_code"],
                "batch": subject["batch"],
                "faculty": subject["faculty"],
                "duration": lab_hours,
                "room_type": "Lab"
            })

    # Schedule longer sessions first
    sessions.sort(key=lambda x: x["duration"], reverse=True)

    return sessions


def generate_timetable(
    subjects,
    batches,
    faculty,
    rooms,
    availability
):
    """Generate a timetable using CSP backtracking."""

    if not subjects:
        return None, "Please add subjects first."

    sessions = generate_sessions(subjects)

    batch_strength = {
        batch["batch_name"]: batch["strength"]
        for batch in batches
    }

    faculty_names = {
        member["faculty_name"]
        for member in faculty
    }

    timetable = []
    occupied_faculty = set()
    occupied_batches = set()
    occupied_rooms = set()

    def backtrack(index):

        if index == len(sessions):
            return True

        session = sessions[index]

        if session["faculty"] not in faculty_names:
            return False

        duration = session["duration"]

        for day in DAYS:

            for start in range(len(TIME_SLOTS) - duration + 1):

                required_slots = TIME_SLOTS[start:start + duration]

                if not faculty_is_available(
                    session["faculty"],
                    day,
                    required_slots,
                    availability
                ):
                    continue

                valid_rooms = []

                for room in rooms:

                    if session["room_type"] == "Classroom":
                        if room["room_type"] != "Classroom":
                            continue
                    else:
                        if room["room_type"] not in [
                            "Computer Lab",
                            "Science Lab"
                        ]:
                            continue

                    if room["capacity"] < batch_strength.get(
                        session["batch"], 0
                    ):
                        continue

                    valid_rooms.append(room)

                for room in valid_rooms:

                    conflict = False

                    for slot in required_slots:

                        key = (day, slot)

                        if (
                            (session["faculty"], key) in occupied_faculty
                            or (session["batch"], key) in occupied_batches
                            or (room["room_name"], key) in occupied_rooms
                        ):
                            conflict = True
                            break

                    if conflict:
                        continue

                    # Assign this session
                    entry = {
                        "Day": day,
                        "Time": " + ".join(required_slots),
                        "Subject": session["subject"],
                        "Subject Code": session["code"],
                        "Batch": session["batch"],
                        "Faculty": session["faculty"],
                        "Room": room["room_name"],
                        "Session Type": session["room_type"],
                        "Duration": duration
                    }

                    timetable.append(entry)

                    for slot in required_slots:
                        key = (day, slot)

                        occupied_faculty.add((session["faculty"], key))
                        occupied_batches.add((session["batch"], key))
                        occupied_rooms.add((room["room_name"], key))

                    if backtrack(index + 1):
                        return True

                    # Undo assignment when backtracking
                    timetable.pop()

                    for slot in required_slots:
                        key = (day, slot)

                        occupied_faculty.remove((session["faculty"], key))
                        occupied_batches.remove((session["batch"], key))
                        occupied_rooms.remove((room["room_name"], key))

        return False

    if backtrack(0):
        return timetable, "Timetable generated successfully!"

    return None, (
        "No valid timetable found. Check faculty availability, "
        "room capacity, room types and weekly subject hours."
    )