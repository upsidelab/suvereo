class TestPythonSession:
    def test_variables_and_imports_carry_over(self, python):
        python.run("import math\nradius = 2", 5)

        result = python.run("print(round(math.pi * radius ** 2, 2))", 5)

        assert result == {"exit_code": 0, "stdout": "12.57\n", "stderr": "", "timed_out": False, "state_reset": False}

    def test_the_last_expression_is_shown_like_in_a_notebook(self, python):
        assert python.run("x = 20\nx + 1", 5)["stdout"] == "21\n"
        assert python.run("None", 5)["stdout"] == ""

    def test_an_error_returns_the_traceback_and_keeps_the_state(self, python):
        python.run("rows = [1, 2]", 5)

        result = python.run("rows[5]", 5)

        assert result["exit_code"] == 1
        assert "IndexError" in result["stderr"]
        assert "python_worker" not in result["stderr"]
        assert python.run("rows", 5)["stdout"] == "[1, 2]\n"

    def test_a_syntax_error_is_reported(self, python):
        result = python.run("def (", 5)

        assert result["exit_code"] == 1
        assert "SyntaxError" in result["stderr"]

    def test_timeout_interrupts_and_the_session_survives(self, python):
        python.run("kept = 'yes'", 5)

        result = python.run("import time\nwhile True:\n    time.sleep(0.01)", 0.3)

        assert (result["timed_out"], result["state_reset"], result["exit_code"]) == (True, False, 130)
        assert "KeyboardInterrupt" in result["stderr"]
        assert python.run("kept", 5)["stdout"] == "'yes'\n"

    def test_code_that_swallows_the_interrupt_restarts_the_session(self, python):
        python.run("kept = 'yes'", 5)

        result = python.run(
            "import time\nwhile True:\n    try:\n        time.sleep(0.01)\n    except KeyboardInterrupt:\n        pass",
            0.3,
        )

        assert (result["timed_out"], result["state_reset"]) == (True, True)
        assert "NameError" in python.run("kept", 5)["stderr"]

    def test_subprocess_output_is_captured(self, python):
        assert python.run("import os\nprint('a')\nos.system('echo b')", 5)["stdout"] == "a\nb\n0\n"

    def test_sys_exit_keeps_the_session(self, python):
        python.run("kept = 1", 5)

        assert python.run("import sys\nsys.exit(4)", 5)["exit_code"] == 4
        assert python.run("kept", 5) == {
            "exit_code": 0,
            "stdout": "1\n",
            "stderr": "",
            "timed_out": False,
            "state_reset": False,
        }

    def test_sys_exit_with_a_bool_keeps_the_session(self, python):
        python.run("kept = 1", 5)

        assert python.run("import sys\nsys.exit(True)", 5)["exit_code"] == 1
        assert python.run("kept", 5)["state_reset"] is False

    def test_sys_exit_with_a_message_prints_it(self, python):
        result = python.run("import sys\nsys.exit('input file missing')", 5)

        assert (result["exit_code"], result["stderr"]) == (1, "input file missing\n")

    def test_closing_stdout_keeps_the_session(self, python):
        python.run("kept = 1", 5)

        python.run("import os\nos.close(1)", 5)

        assert python.run("kept", 5) == {
            "exit_code": 0,
            "stdout": "1\n",
            "stderr": "",
            "timed_out": False,
            "state_reset": False,
        }

    def test_user_code_sees_no_trace_of_the_worker(self, python):
        result = python.run("import os, sys\nsys.argv, 'SANDBOXD_TOKEN' in os.environ", 5)

        assert result["stdout"] == "([''], False)\n"
