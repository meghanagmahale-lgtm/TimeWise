import streamlit as st
import pandas as pd


def show_institutional_data():

    # Ensure session state lists exist
    if "departments" not in st.session_state:
        st.session_state.departments = []

    if "batches" not in st.session_state:
        st.session_state.batches = []

    if "faculty" not in st.session_state:
        st.session_state.faculty = []

    if "rooms" not in st.session_state:
        st.session_state.rooms = []

    st.title("Institutional Data")
    st.caption("Manage departments, student batches, faculty and classrooms.")

    tab1, tab2, tab3, tab4 = st.tabs([
        "Departments",
        "Batches",
        "Faculty",
        "Rooms"
    ])

    # --------------------------------
    # 1. DEPARTMENTS
    # --------------------------------
    with tab1:

        st.subheader("Add Department")

        with st.form("department_form"):
            department_name = st.text_input("Department Name")
            submitted = st.form_submit_button("Add Department")

            if submitted:
                name = department_name.strip()

                if not name:
                    st.error("Please enter a department name.")

                elif any(d.lower() == name.lower()
                         for d in st.session_state.departments):
                    st.warning("This department already exists.")

                else:
                    st.session_state.departments.append(name)
                    st.success(f"{name} added successfully!")

        st.divider()
        st.subheader("Existing Departments")

        if st.session_state.departments:
            for department in st.session_state.departments:
                st.write(f"🏢 {department}")
        else:
            st.info("No departments added yet.")

    # --------------------------------
    # 2. STUDENT BATCHES
    # --------------------------------
    with tab2:

        st.subheader("Add Student Batch")

        if not st.session_state.departments:
            st.info("Please add a department first.")

        else:
            with st.form("batch_form"):

                batch_name = st.text_input("Batch Name")

                department = st.selectbox(
                    "Department",
                    st.session_state.departments
                )

                strength = st.number_input(
                    "Number of Students",
                    min_value=1,
                    max_value=500,
                    value=60
                )

                submitted = st.form_submit_button("Add Batch")

                if submitted:
                    name = batch_name.strip()

                    if not name:
                        st.error("Please enter a batch name.")

                    elif any(
                        b["batch_name"].lower() == name.lower()
                        for b in st.session_state.batches
                    ):
                        st.warning("This batch already exists.")

                    else:
                        st.session_state.batches.append({
                            "batch_name": name,
                            "department": department,
                            "strength": strength
                        })

                        st.success(f"{name} added successfully!")

        st.divider()
        st.subheader("Existing Batches")

        if st.session_state.batches:
            st.dataframe(
                pd.DataFrame(st.session_state.batches),
                use_container_width=True,
                hide_index=True
            )
        else:
            st.info("No batches added yet.")

    # --------------------------------
    # 3. FACULTY
    # --------------------------------
    with tab3:

        st.subheader("Add Faculty")

        if not st.session_state.departments:
            st.info("Please add a department first.")

        else:
            with st.form("faculty_form"):

                faculty_name = st.text_input("Faculty Name")

                department = st.selectbox(
                    "Department",
                    st.session_state.departments
                )

                submitted = st.form_submit_button("Add Faculty")

                if submitted:
                    name = faculty_name.strip()

                    if not name:
                        st.error("Please enter the faculty name.")

                    elif any(
                        f["faculty_name"].lower() == name.lower()
                        for f in st.session_state.faculty
                    ):
                        st.warning("This faculty member already exists.")

                    else:
                        st.session_state.faculty.append({
                            "faculty_name": name,
                            "department": department
                        })

                        st.success(f"{name} added successfully!")

        st.divider()
        st.subheader("Existing Faculty")

        if st.session_state.faculty:
            st.dataframe(
                pd.DataFrame(st.session_state.faculty),
                use_container_width=True,
                hide_index=True
            )
        else:
            st.info("No faculty members added yet.")

    # --------------------------------
    # 4. CLASSROOMS AND LABS
    # --------------------------------
    with tab4:

        st.subheader("Add Classroom / Lab")

        with st.form("room_form"):

            room_name = st.text_input("Room Name")

            capacity = st.number_input(
                "Room Capacity",
                min_value=1,
                max_value=1000,
                value=60
            )

            room_type = st.selectbox(
                "Room Type",
                ["Classroom", "Computer Lab", "Science Lab"]
            )

            submitted = st.form_submit_button("Add Room")

            if submitted:
                name = room_name.strip()

                if not name:
                    st.error("Please enter a room name.")

                elif any(
                    r["room_name"].lower() == name.lower()
                    for r in st.session_state.rooms
                ):
                    st.warning("This room already exists.")

                else:
                    st.session_state.rooms.append({
                        "room_name": name,
                        "capacity": capacity,
                        "room_type": room_type
                    })

                    st.success(f"{name} added successfully!")

        st.divider()
        st.subheader("Existing Rooms")

        if st.session_state.rooms:
            st.dataframe(
                pd.DataFrame(st.session_state.rooms),
                use_container_width=True,
                hide_index=True
            )
        else:
            st.info("No rooms added yet.")