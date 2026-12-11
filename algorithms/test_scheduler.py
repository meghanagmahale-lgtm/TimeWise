from scheduler import generate_timetable


# Two student batches
batches = [
    {"batch_name": "CSE-A", "strength": 60},
    {"batch_name": "CSE-B", "strength": 55}
]

# Two faculty members
faculty = [
    {"faculty_name": "Dr. Priya", "department": "CSE"},
    {"faculty_name": "Prof. Rahul", "department": "CSE"}
]

# Available classrooms and laboratories
rooms = [
    {
        "room_name": "Room 101",
        "capacity": 70,
        "room_type": "Classroom"
    },
    {
        "room_name": "Computer Lab 1",
        "capacity": 65,
        "room_type": "Computer Lab"
    }
]

# Subjects for both batches
subjects = [
    {
        "subject_name": "Python Programming",
        "subject_code": "CS101",
        "batch": "CSE-A",
        "faculty": "Dr. Priya",
        "lecture_hours": 2,
        "lab_hours": 2
    },
    {
        "subject_name": "Database Management",
        "subject_code": "CS102",
        "batch": "CSE-B",
        "faculty": "Prof. Rahul",
        "lecture_hours": 2,
        "lab_hours": 2
    }
]

# Make both faculty members available throughout the week
availability = []

days = [
    "Monday", "Tuesday", "Wednesday",
    "Thursday", "Friday", "Saturday"
]

slots = [
    "09:00 - 10:00",
    "10:00 - 11:00",
    "11:00 - 12:00",
    "12:00 - 13:00",
    "14:00 - 15:00",
    "15:00 - 16:00",
    "16:00 - 17:00"
]

for member in faculty:
    for day in days:
        availability.append({
            "faculty_name": member["faculty_name"],
            "day": day,
            "available_slots": slots
        })


# Generate timetable
timetable, message = generate_timetable(
    subjects,
    batches,
    faculty,
    rooms,
    availability
)

print("\n", message)

if timetable:

    print("\nGENERATED TIMETABLE")
    print("-" * 60)

    for entry in timetable:
        print(entry)

    # Check that all sessions were scheduled
    assert len(timetable) == 6, (
        "Expected six sessions: three for each batch."
    )

    # Check for consecutive lab slots
    for entry in timetable:
        if entry["Session Type"] == "Lab":
            assert entry["Duration"] == 2
            assert " + " in entry["Time"]

    # Check for double-bookings
    occupied = set()

    for entry in timetable:
        for slot in entry["Time"].split(" + "):

            faculty_key = (entry["Day"], slot, entry["Faculty"])
            batch_key = (entry["Day"], slot, entry["Batch"])
            room_key = (entry["Day"], slot, entry["Room"])

            assert faculty_key not in occupied
            assert batch_key not in occupied
            assert room_key not in occupied

            occupied.add(faculty_key)
            occupied.add(batch_key)
            occupied.add(room_key)

    print("\nALL TESTS PASSED!")

else:
    print("\nTEST FAILED!")