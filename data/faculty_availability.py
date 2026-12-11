import streamlit as st
import pandas as pd


def show_faculty_availability():

    if "faculty_availability" not in st.session_state:
        st.session_state.faculty_availability = []

    st.title("Faculty Availability")
    st.caption("Define the working days and time slots available for each faculty member.")

    if not st.session_state.faculty:
        st.warning("Please add faculty members in Institutional Data first.")
        return

    days = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday"
    ]

    time_slots = [
        "09:00 - 10:00",
        "10:00 - 11:00",
        "11:00 - 12:00",
        "12:00 - 13:00",
        "14:00 - 15:00",
        "15:00 - 16:00",
        "16:00 - 17:00"
    ]

    st.subheader("Set Faculty Availability")

    with st.form("availability_form"):

        faculty_names = [
            f["faculty_name"]
            for f in st.session_state.faculty
        ]

        faculty_name = st.selectbox(
            "Select Faculty",
            faculty_names
        )

        selected_days = st.multiselect(
            "Available Days",
            days
        )

        selected_slots = st.multiselect(
            "Available Time Slots",
            time_slots
        )

        submitted = st.form_submit_button("Save Availability")

        if submitted:

            if not selected_days or not selected_slots:
                st.error("Please select at least one day and one time slot.")

            else:
                st.session_state.faculty_availability = [
                    item for item in st.session_state.faculty_availability
                    if item["faculty_name"] != faculty_name
                ]

                for day in selected_days:
                    st.session_state.faculty_availability.append({
                        "faculty_name": faculty_name,
                        "day": day,
                        "available_slots": selected_slots
                    })

                st.success("Faculty availability saved successfully!")

    st.divider()
    st.subheader("Availability Records")

    if st.session_state.faculty_availability:
        records = []

        for item in st.session_state.faculty_availability:
            records.append({
                "Faculty": item["faculty_name"],
                "Day": item["day"],
                "Available Slots": ", ".join(item["available_slots"])
            })

        st.dataframe(
            pd.DataFrame(records),
            use_container_width=True,
            hide_index=True
        )
    else:
        st.info("No availability records added yet.")