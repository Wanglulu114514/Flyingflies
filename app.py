from pathlib import Path

import streamlit as st
from streamlit.components.v1 import declare_component


st.set_page_config(page_title="今晚别想睡。", page_icon="🦟", layout="wide")
st.markdown(
    """
    <style>
      [data-testid="stHeader"], [data-testid="stToolbar"],
      [data-testid="stDecoration"], #MainMenu, footer { display: none; }
      [data-testid="stAppViewContainer"], .stApp { background: #17141f; }
      [data-testid="stMainBlockContainer"] {
        max-width: none; padding: 0 !important;
      }
      [data-testid="stVerticalBlock"] { gap: 0; }
      iframe { display: block; width: 100% !important; color-scheme: dark; }
    </style>
    """,
    unsafe_allow_html=True,
)

game = declare_component("mosquito_panic", path=Path(__file__).parent / "frontend")
game(key="mosquito-panic")
