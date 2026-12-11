import streamlit as st
import pandas as pd


def show_subjects():

    # Initialize subjects storage
    if "subjects" not in st.session_state:
        st.session_state.subjects = []

    st.title("Subject Management")
    st.caption(
        "Add subjects and define their weekly teaching requirements."
    )

    # Get batch names safely
    batch_names = []

    for b in st.session_state.batches:
        name = (
            b.get("batch_name")
            or b.get("name")
            or b.get("batch")
        )

        if name:
            batch_names.append(name)

    # Check batches
    if not batch_names:
        st.warning(
            "Please add a student batch in Institutional Data first."
        )
        return

    # Get faculty names safely
    faculty_names = []

    for f in st.session_state.faculty:
        name = (
            f.get("faculty_name")
            or f.get("name")
        )

        if name:
            faculty_names.append(name)

    if not faculty_names:
        st.warning(
            "Please add faculty members in Institutional Data first."
        )
        return

    st.subheader("Register New Subject")

    with st.form("subject_form"):

        subject_name = st.text_input("Subject Name")

        subject_code = st.text_input("Subject Code")

        batch = st.selectbox(
            "Select Student Batch",
            batch_names
        )

        faculty = st.selectbox(
            "Assigned Faculty",
            faculty_names
        )

        col1, col2 = st.columns(2)

        with col1:
            lecture_hours = st.number_input(
                "Weekly Lecture Hours",
                min_value=0,
                max_value=10,
                value=3
            )

        with col2:
            lab_hours = st.number_input(
                "Weekly Lab Hours",
                min_value=0,
                max_value=10,
                value=0
            )

        submitted = st.form_submit_button(
            "Add Subject",
            use_container_width=True
        )

        if submitted:

            name = subject_name.strip()
            code = subject_code.strip()

            if not name or not code:
                st.error(
                    "Please enter both subject name and subject code."
                )

            elif lecture_hours == 0 and lab_hours == 0:
                st.error(
                    "Enter at least one lecture or lab hour."
                )

            elif any(
                s["subject_code"].lower() == code.lower()
                and s["batch"] == batch
                for s in st.session_state.subjects
            ):
                st.warning(
                    "This subject code already exists for this batch."
                )

            else:

                st.session_state.subjects.append({
                    "subject_name": name,
                    "subject_code": code,
                    "batch": batch,
                    "faculty": faculty,
                    "lecture_hours": int(lecture_hours),
                    "lab_hours": int(lab_hours)
                })

                st.success(
                    f"{name} added successfully!"
                )

    # Display registered subjects
    st.divider()
    st.subheader("Registered Subjects")

    if st.session_state.subjects:

        df = pd.DataFrame(
            st.session_state.subjects
        )

        st.dataframe(
            df,
            use_container_width=True,
            hide_index=True
        )

    else:
        st.info("No subjects registered yet.")