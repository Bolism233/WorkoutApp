from __future__ import annotations

import pytest

from v2r import core


def quiet(_msg: str) -> None:
    pass


@pytest.mark.parametrize("url, name", [
    ("https://youtube.com/watch?v=abc", "youtube"),
    ("https://m.youtube.com/watch?v=abc", "youtube"),
    ("https://youtu.be/abc", "youtube"),
    ("https://www.instagram.com/share/x", "instagram"),
    ("https://www.tiktok.com/@a/video/1", "tiktok"),
    ("https://v.douyin.com/x/", "douyin"),
])
def test_detect_platform(url, name):
    assert core.detect_platform(url) == name


def test_unknown_link():
    with pytest.raises(core.UnsupportedLink):
        core.detect_platform("https://example.com/v")
    assert issubclass(core.UnsupportedLink, ValueError)


def test_video_key():
    assert core.video_key("https://www.youtube.com/watch?v=Ab-_12", "youtube") == "youtube-Ab-_12"
    assert core.video_key("https://www.instagram.com/share/MadeUp123/", "instagram") == "instagram-MadeUp123"


def test_to_seconds():
    assert core.to_seconds("01:05") == 65
    assert core.to_seconds("1:00:02") == 3602
    assert core.to_seconds(7) == 7.0
    assert core.to_seconds(None) is None
    assert core.to_seconds("soon") is None


def test_best_frame_is_moved_past_the_title_card():
    data = {"exercises": [
        {"t_start": "00:10", "t_end": "00:30", "t_best_frame": "00:11"},
        {"t_start": "00:40", "t_end": "00:42", "t_best_frame": "00:40"},
    ]}
    core.normalize_timestamps(data, 60.0, log=quiet)
    assert [e["t_best_frame"] for e in data["exercises"]] == [14, 42]
    assert "timestamp_scale" not in data


def test_timestamps_past_the_end_are_scaled_back():
    data = {"exercises": [{"t_start": "00:30", "t_end": "01:30", "t_best_frame": "01:00"}]}
    messages = []
    core.normalize_timestamps(data, 60.0, log=messages.append)
    assert data["exercises"][0] == {"t_start": 20.0, "t_end": 60.0, "t_best_frame": 40.0}
    assert data["timestamp_scale"] == 0.667
    assert messages[0].startswith("[fix]")


def test_sets_need_a_source():
    data = {"exercises": [
        {"name": "A", "sets": 3, "sets_source": "3 rounds"},
        {"name": "B", "sets": 1},
        {"name": "C", "sets": 2, "sets_source": "  "},
    ]}
    core.drop_unstated_sets(data, log=quiet)
    assert [e["sets"] for e in data["exercises"]] == [3, None, None]


def ex(name, a, b, zh=None):
    return {"name": name, "name_zh": zh, "t_start": a, "t_end": b}


def test_previous_names_follow_the_time_span():
    data = {"exercises": [ex("New one", 0, 10), ex("Other", 50, 60)]}
    core.keep_previous_names(data, [ex("Old one", 4, 14, "旧名")], log=quiet)
    assert [e["name"] for e in data["exercises"]] == ["Old one", "Other"]
    assert data["exercises"][0]["name_zh"] == "旧名"


def test_a_previous_exercise_is_used_once():
    data = {"exercises": [ex("First", 0, 10), ex("Second", 0, 10)]}
    core.keep_previous_names(data, [ex("Old", 0, 10)], log=quiet)
    assert [e["name"] for e in data["exercises"]] == ["Old", "Second"]


def test_prompt_has_length_and_names():
    prompt = core.build_prompt(95.0, {"Glute bridge": "臀桥", "Plank": None}, [ex("Dead bug", 5, 65, "死虫")])
    assert "01:35" in prompt
    assert "{duration_mmss}" not in prompt
    assert "  00:05-01:05 Dead bug (死虫)" in prompt
    assert "名字列表: Glute bridge (臀桥); Plank" in prompt
    assert prompt.endswith(core.naming_rules({"Glute bridge": "臀桥", "Plank": None}, [ex("Dead bug", 5, 65, "死虫")]))


def test_prompt_without_known_names():
    assert "名字列表: " not in core.naming_rules({}, [])


def test_known_names_do_not_repeat_by_case():
    known = {"Plank": "平板"}
    out = core.merge_known_names(known, {"exercises": [
        {"name": "plank"}, {"name": "Dead bug", "name_zh": "死虫"}, {"name": "DEAD BUG"}, {"name": ""},
    ]})
    assert out == {"Plank": "平板", "Dead bug": "死虫"}


@pytest.mark.parametrize("url, key", [
    ("https://www.youtube.com/watch?v=AbC_1-x&t=30s", "youtube.com/watch?v=AbC_1-x"),
    ("https://youtu.be/AbC_1-x?si=zz", "youtube.com/watch?v=AbC_1-x"),
    ("https://m.youtube.com/shorts/AbC_1-x/", "youtube.com/watch?v=AbC_1-x"),
    ("HTTP://WWW.Instagram.com/reel/AbC/?igsh=1#x", "instagram.com/reel/AbC"),
    ("https://instagram.com/reel/AbC", "instagram.com/reel/AbC"),
    ("https://m.tiktok.com/@a/video/12/?lang=en", "tiktok.com/@a/video/12"),
])
def test_normalize_link(url, key):
    assert core.normalize_link(url) == key


@pytest.mark.parametrize("location, expected", [
    ("https://www.instagram.com/reel/DhMadeUp1/?hvrq=x", "https://www.instagram.com/reel/DhMadeUp1/"),
    ("/reel/DhMadeUp1/", "https://www.instagram.com/reel/DhMadeUp1/"),
    ("https://www.instagram.com/accounts/login/?next=https%3A%2F%2Fwww.instagram.com%2Freel%2FDhMadeUp1%2F%3Fhvrq%3Dx&is_from_rle",
     "https://www.instagram.com/reel/DhMadeUp1/"),
    ("https://www.instagram.com/accounts/login/?next=%2Fp%2FAbC_1-2%2F", "https://www.instagram.com/p/AbC_1-2/"),
    ("https://www.instagram.com/accounts/login/", None),
    ("https://example.com/reel/x/", None),
])
def test_instagram_post_from_redirect(location, expected):
    from v2r.core import instagram_post_from_redirect
    assert instagram_post_from_redirect(location) == expected
