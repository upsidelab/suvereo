from suvereo_common.sandbox import SandboxTemplate

PYTHON_DATA_TEMPLATE = SandboxTemplate(
    name="python-data",
    image="suvereo/sandbox-python",
    description="Python 3 with pandas, numpy, matplotlib, openpyxl, python-docx and pypdf.",
)
