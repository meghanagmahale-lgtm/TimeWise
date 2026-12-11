import streamlit as st
from data.institutional_data import show_institutional_data
from data.subjects import show_subjects 
from data.faculty_availability import show_faculty_availability 
from algorithms.scheduler import generate_timetable
import pandas as pd
# Page configuration
st.set_page_config(
    page_title="TimeWise | Academic Scheduler",
    page_icon="📅",
    layout="wide"
)

# Initialize application data
if "departments" not in st.session_state:
    st.session_state.departments = []

if "batches" not in st.session_state:
    st.session_state.batches = []

if "faculty" not in st.session_state:
    st.session_state.faculty = []

if "rooms" not in st.session_state:
    st.session_state.rooms = [] 

if "subjects" not in st.session_state:
     st.session_state.subjects = []

if "faculty_availability" not in st.session_state:
    st.session_state.faculty_availability = []

if "generated_timetable" not in st.session_state:
    st.session_state.generated_timetable = []

# Sidebar navigation
with st.sidebar:
    st.title("📅 TimeWise")
    st.caption("Smart Academic Scheduling")

    st.divider()

    page = st.radio(
        "NAVIGATION",
        [
            "Dashboard",
            "Institutional Data",
            "Subject Management",
            "Faculty Availability",
            "Generate Timetable",
            "Timetable Viewer",
            "Conflict Resolution"
        ]
    )

    st.divider()
    st.caption("Academic Scheduling Platform")
    st.caption("Version 1.0")

# Dashboard
if page == "Dashboard":

    st.title("Academic Dashboard")
    st.caption("Manage your academic scheduling activities.")

    col1, col2, col3, col4 = st.columns(4)

    col1.metric(
        "Departments",
        len(st.session_state.departments)
    )

    col2.metric(
        "Faculty",
        len(st.session_state.faculty)
    )

    col3.metric(
        "Classrooms",
        len(st.session_state.rooms)
    )

    col4.metric(
        "Batches",
        len(st.session_state.batches)
    )

    st.divider()

    st.subheader("Welcome to TimeWise")

    st.write(
        "Generate conflict-free academic timetables "
        "and manage unexpected scheduling changes."
    )

    st.info(
        "Start by adding your institutional data "
        "before generating a timetable."
    )

# Institutional Data
elif page == "Institutional Data":

    show_institutional_data()

elif page == "Subject Management":
        show_subjects()

elif page == "Faculty Availability":
    show_faculty_availability()

# Generate Timetable
elif page == "Generate Timetable":
    
    st.title("Generate Academic Timetable")

    st.write(
        "Generate a timetable using institutional data, "
        "faculty availability and scheduling constraints."
    )

    if st.button("Generate Timetable", type="primary"):

        timetable, message = generate_timetable(
            st.session_state.subjects,
            st.session_state.batches,
            st.session_state.faculty,
            st.session_state.rooms,
            st.session_state.faculty_availability
        )

        if timetable:
            st.session_state.generated_timetable = timetable
            st.success(message)
        else:
            st.error(message)

    if st.session_state.generated_timetable:

        st.subheader("Generated Timetable")

        df = pd.DataFrame(
            st.session_state.generated_timetable
        )

        st.dataframe(
            df,
            use_container_width=True,
            hide_index=True
        )

        csv = df.to_csv(index=False).encode("utf-8")

        st.download_button(
            "Download Timetable CSV",
            data=csv,
            file_name="TimeWise_Timetable.csv",
            mime="text/csv"
        )

# Timetable Viewer
elif page == "Timetable Viewer":

    st.title("Timetable Viewer")

    st.info(
        "Your generated timetable will appear here."
    )

# Conflict Resolution
elif page == "Conflict Resolution":

    st.title("Conflict Resolution")

    st.info(
        "The automatic conflict resolution system will be implemented next."
    )