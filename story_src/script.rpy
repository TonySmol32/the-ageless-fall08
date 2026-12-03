define fake_garages = ["gar2", "gar3", "gar4"]
define flash = Fade(0.05, 0.0, 0.15, color="#ffffff")
init python:
    if "old_film_overlay" not in config.overlay_screens:
        config.overlay_screens.append("old_film_overlay")
    # --- ШЕЙДЕР: АККУРАТНЫЙ НЕОН (меньший объем + мягкая интенсивность) ---
    renpy.register_shader("custom.glow_outline", variables="""
        uniform float u_time;
        uniform vec2 res0;
        uniform sampler2D tex0;
        attribute vec2 a_tex_coord;
        varying vec2 v_tex_coord;
    """, fragment_300="""
        float width = 2.0;
        vec2 offset = width / res0;
        vec4 color = texture2D(tex0, v_tex_coord);
        float a = color.a;
       
        a = max(a, texture2D(tex0, v_tex_coord + vec2(offset.x, 0.0)).a);
        a = max(a, texture2D(tex0, v_tex_coord - vec2(offset.x, 0.0)).a);
        a = max(a, texture2D(tex0, v_tex_coord + vec2(0.0, offset.y)).a);
        a = max(a, texture2D(tex0, v_tex_coord - vec2(0.0, offset.y)).a);
       
        float t = u_time * 10.0;
       
        float flicker =
            sin(t * 1.73) * 0.06 +
            sin(t * 4.21) * 0.04 +
            sin(t * 7.63) * 0.02;
       
        float noise = fract(sin(t * 123.456) * 43758.5453) * 0.02;
        flicker += noise;
       
        float pulse = 1.0 + flicker;
        pulse = clamp(pulse, 0.9, 1.1);
       
        vec4 glow_color = vec4(0.9, 0.9, 0.85, 0.6) * pulse;
       
        gl_FragColor = mix(glow_color * a * 0.5, color, color.a);
    """)

# Персонажи
define ar = Character("Аркадий", color="#000000", who_bold=True)
define nar = Character(None, what_color="#000000", what_italic=True)
define stor = Character("Сторож", color="#ff0000", who_bold=True)
define alt = Character("Альтушка", color="#ab274f", who_bold=True)
define lun = Character("Лунь", color="#ab274f", who_bold=True)
define nat = Character("Гопница", color="#5a3e1b", who_bold=True)
define nataha = Character("Натаха", color="#5a3e1b", who_bold=True)
define sveta = Character("Студентка", color="#2f5d7c", who_bold=True)
define svet = Character("Света", color="#2f5d7c", who_bold=True)
define alina = Character("Алина", color="#3d3d6b", who_bold=True)
define sipa = Character("Сипа", color="#6b5a3d", who_bold=True)
define kislyi = Character("Кислый", color="#6b5a3d", who_bold=True)

# Переменные
default has_drunk_beer = False
default beer_refusal_count = 0
default read_note_first = True
default calendar_clicks = 0
default komp_checked = False
default sdelka_storoj = False
default lun_relation = 0
default nat_relation = 0
default refused_rude = False
default refused_bribe = False
default guard_options_reduced = False
default robbed_by_nat = False
default sotka = False
default plan = True
default alcohol = 0
default nat_drinks_with_us = False
default sveta_relation = 0

# --- ПЕРЕХОД К ДНЮ 2 ---
default day1_last_success = None
# "nat" | "lun" | "sveta" | None (None = ни одна ветка не завершилась успехом)
default alina_relation = 0
default day2_park_left_lun_once = False
default arkady_fake_name = False
default day3_route_lun = False
default day3_route_nat_mandatory = False
default day3_route_sveta = False
default day3_route_alina = False

# --- Явные флаги "знаю / не знаю" персонажа и настроение прибытия в
# локацию (пересчитываются заново в day2_router, эти default нужны только
# для безопасной инициализации/сохранений) ---
default met_natakha = False
default met_lun = False
default met_sveta = False
default liked_natakha = False
default liked_lun = False
default liked_sveta = False
default angry_natakha = False
default angry_lun = False
default angry_sveta = False
default park_mood = "neutral"
default garages_mood = "neutral"
default sharaga_mood = "neutral"
default center_mood = "neutral"

# --- Система "минимум две встречи за день" ---
# Локация помечается "done", как только я её посетил и разговор с человеком
# там завершился (неважно, чем). День 2 позволяет посетить максимум ДВЕ
# локации: после первой, если я не дал стопроцентного согласия, я
# возвращаюсь к выбору локации (уже без посещённой) для второй попытки;
# после второй — день заканчивается в любом случае.
default day2_park_done = False
default day2_garages_done = False
default day2_sharaga_done = False
default day2_center_done = False
default day2_meetings_count = 0

# "Я постараюсь, но не обещаю" — записываю номер, но твёрдой договорённости
# нет. Если таких набралось двое, утром Дня 3 придётся выбирать между ними.
default day2_lun_maybe = False
default day2_nat_maybe = False
default day2_sveta_maybe = False
default day2_nat_pending_return = False
default day2_sveta_pending_return = False
default day2_sveta_variant_is_2 = False
default day2_kotlety_mentioned = False
default day2_lun_introduced = False
default day2_lun_stage = "none"
# "none" | "left_early" (ушёл до котлет) | "left_after_food" (поел, отказался
# идти в гаражи) — определяет, куда ведёт "Вернуться к Лунь" в меню локаций.

# Изображения (ТОЧНЫЕ ИМЕНА ФАЙЛОВ, как они лежат в папке images)
image black = "#000000"
image lenivo = "lenivo.png"
image sakuraPC = "sakuraPC.png"
image room28_pc_off = "room28 pc off.png"
image room28_pc_on = "room28 pc on.png"
image kitchen28 = "Kitchen28.png"
image hol28cl = "hol28cl.png"
image hol28op = "hol28op.png"
image oldface = "oldface.png"
image pc28 = "pc28.png"
image onpc1 = "onpc1.png"
image onpc2 = "onpc2.png"
image onpc3 = "onpc3.png"
image onpc4 = "onpc4.png"
image neiroart = "neiroart.png"
image ispug = "ispug.png"
image angry = "angry.png"
image batya = "batya.png"
image room08 = "room08.png"
image room08ev = "room08ev.png"
image old_pc = "old_pc.png"
image kitchen_08 = "kitchen_08.png"
image zapiska1 = "zapiska1.png"
image zapiska2 = "zapiska2.png"
image kalendar1 = "kalendar1.png"
image kalendar2 = "kalendar2.png"
image kalendar3 = "kalendar3.png"
image kalendar3_copy = "kalendar3.png"
image face = "face.png"
image look_at_hands = "look at hands.png"
image sitting = "sitting.png"
image hol08_closed = "hol08 closed.png"
image hol08_open = "hol08 open.png"
image bed = "bed.png"
image tumba1 = "tumba1.png"
image tumba2 = "tumba2.png"
image sotka = "sotka.png"
image old_pc2 = "old_pc2.png"
image desktop1 = "desktop1.png"
image podush = "podush.png"
image hol08door = "hol08door.png"
image hol28door = "hol28door.png"
image garaj_vhod = "Garaj-Vhod.png"
image garaj_okno = "Garaj-Vhod-okno.png"
image storoj = "storoj.png"
image dvorka = "dvorka.png"
image gar1 = "gar1.png"
image gar2 = "gar2.png"
image gar3 = "gar3.png"
image gar4 = "gar4.png"
image L normal = "L normal.png"
image L drink = "L drink.png"
image L drop = "L drop.png"
image L drop2 = "L drop2.png"
image L drop3 = "L drop2.png"
image L smile = "L smile.png"
image L drink2 = "L drink2.png"
image L laugh = "L laugh.png"
image L wave = "L wave.png"
image gar_open = "gar-open.png"
image ingar = "ingar.png"
image ingar2 = "ingar2.png"
image ingar_couch1 = "ingar-couch1.png"
image ingarcouchlun = "ingarcouchlun.png"
image ingarcouchlun2 = "ingarcouchlun2.png"
image gardrink = "gardrink.png"
image effect_screen = "effect-screen.png"
image garnight = "garnight.png"
image garnight2 = "garnight2.png"
image garexit = "garexit.png"
image ang1 = "ang1.png"
image gardrink2 = "gardrink2.png"
image gardrink3 = "gardrink3.png"
image gardrink4 = "gardrink4.png"
image gardrink5 = "gardrink5.png"
image park = "park.png"
image park2 = "park2.png"
image park3 = "park3.png"
image park4 = "park4.png"
image nataha_serious = "nataha serious.png"
image nataha_grab = "nataha grab.png"
image nataha_koshel = "nataha koshel.png"
image nataha_hit = "nataha hit.png"
image nataha_idle = "nataha idle.png"
image nataha_think = "nataha think.png"
image nataha_ok = "nataha ok.png"
image parkmarket = "parkmarket.png"
image parkmarket_door = "parkmarket-door.png"
image inmagaz = "inmagaz.png"
image ostapark = "ostapark.png"
image parkdrink = "parkdrink.png"
image parkdrink2 = "parkdrink2.png"
image parkdrink3 = "parkdrink3.png"
image natapark = "natapark.png"
image natabeer = "natabeer.png"

# --- Изображения: ветка ларька (Света) ---
image dvor1 = "dvor1.png"
image dvor2 = "dvor2.png"
image larek = "larek.png"
image larek_sveta = "larek-sveta.png"
image larek_sveta2 = "larek-sveta2.png"
image upal1 = "upal1.png"
image upal2 = "upal2.png"
image upal3 = "upal3.png"
image upal4 = "upal4.png"
image larek1 = "larek1.png"

image sveta idle = "sveta idle.png"
image sveta otv1 = "sveta otv1.png"
image sveta drink = "sveta drink.png"
image sveta otv2 = "sveta otv2.png"
image sveta otv3 = "sveta otv3.png"
image sveta look = "sveta look.png"
image sveta happy = "sveta happy.png"
image sveta angry = "sveta angry.png"
image sveta bottle off1 = "sveta bottle off1.png"
image sveta bottle off2 = "sveta bottle off2.png"
image sveta bottle drop1 = "sveta bottle drop1.png"
image sveta bottle drop2 = "sveta bottle drop2.png"
image sveta bottle drop3 = "sveta bottle drop3.png"

# --- Фоны: прогулка со Светой по городу ---
image sveta_city1 = "sveta-city1.png"
image sveta_city2 = "sveta-city2.png"
image sveta_city3 = "sveta-city3.png"
image sveta_city4 = "sveta-city4.png"
image sveta_city5 = "sveta-city5.png"
image sveta_bus = "sveta-bus.png"
image sveta_bus2 = "sveta-bus2.png"
image ostanovka = "ostanovka.png"
image city = "city.png"

# --- Фоны: провал дня (грустная прогулка по двору) ---
image sad1 = "sad1.png"
image sad2 = "sad2.png"
image sad3 = "sad3.png"
image sad4 = "sad4.png"
image sad5 = "sad5.png"
image sad6 = "sad6.png"
image sad7 = "sad7.png"
image sad8 = "sad8.png"

image sveta smoke:
    "sveta smoke1.png"
    pause 2.2
    "sveta smoke2.png"
    pause 0.35
    repeat

# Анимации и Трансформы
image stream_loop:
    "onpc1.png"
    pause 0.6
    "onpc2.png"
    pause 0.5
    "onpc3.png"
    pause 0.7
    "onpc4.png"
    pause 0.5
    repeat

transform glowing_outline:
    mesh True
    shader "custom.glow_outline"

transform old_film_effect:
    mesh True
    shader "custom.old_film"

# --- CRT ШЕЙДЕР ТРАНСФОРМ ---
transform crt_effect:
    mesh True
    shader "akumo.crt"
    u_renpy_factor 0.1
    u_renpy_scanlines 0.08
    u_renpy_border 0.01
    u_renpy_bcolor Color("#000").rgb

transform time_shake:
    xoffset 0
    linear 0.08 xoffset -12
    linear 0.08 xoffset 12
    linear 0.08 xoffset -12
    linear 0.08 xoffset 12
    linear 0.08 xoffset 0
    repeat 5

transform drunk:
    zoom 1.0
    linear 4.0 zoom 1.03 xoffset 4 yoffset 3
    linear 4.0 zoom 1.02 xoffset -5 yoffset -4
    linear 4.0 zoom 1.04 xoffset 6 yoffset 5
    linear 4.0 zoom 1.0 xoffset -3 yoffset -2
    repeat

transform zoom_in:
    zoom 1.0
    linear 0.5 zoom 1.5

transform random_fall:
    anchor (0.5, 0.5)
    pos (0.5, 0.5)
    alpha 1.0
    choice:
        linear 1.0 pos (0.5, 1.5) alpha 0.0
    choice:
        linear 1.0 pos (-0.5, 0.5) alpha 0.0
    choice:
        linear 1.0 pos (1.5, 0.5) alpha 0.0
    choice:
        linear 1.0 pos (0.5, -0.5) alpha 0.0

# Трансформ для эффекта головокружения/плавания (использется в сцене с Натахой)
transform float_woozy:
    zoom 1.0 xoffset 0 yoffset 0 alpha 1.0
    linear 0.3 zoom 1.04 xoffset -8 yoffset 4
    linear 0.4 zoom 0.97 xoffset 10 yoffset -6
    linear 0.35 zoom 1.06 xoffset -12 yoffset 8
    linear 0.4 zoom 0.98 xoffset 9 yoffset -5
    linear 0.3 zoom 1.03 xoffset -7 yoffset 3
    repeat

# Трансформ: быстрый резкий рывок вперед (наскок)
transform lunge_forward:
    zoom 1.0
    linear 0.5 zoom 1.35

# Трансформ: рывок вниз (выхват)
transform grab_snatch:
    yoffset 0
    alpha 1.0
    linear 0.18 yoffset 60
    linear 0.10 yoffset 30
    linear 0.08 yoffset 50

# Трансформ: медленный наезд камеры к нижней части кадра (Аркадий лежит на земле)
transform creep_zoom_low:
    zoom 1.0
    xanchor 0.5 xpos 0.5
    yanchor 1.0 ypos 1.0
    linear 2.5 zoom 1.35

# Экраны

# ГЛОБАЛЬНЫЙ ОВЕРЛЕЙ OLD FILM (накладывается поверх ВСЕГО: фоны, спрайты, кнопки)
screen old_film_overlay:
    zorder 999
    add At("effect_screen", old_film_on)

screen garaj_interact():
    imagebutton:
        idle At("Garaj-Vhod-okno.png", glowing_outline)
        hover im.Grayscale("Garaj-Vhod-okno.png")
        focus_mask True
        xalign 0.5 yalign 0.5
        action Jump("storoj_talk")

screen garaj_entrance_screen():
    imagebutton:
        idle At("Garaj-Vhod-okno.png", glowing_outline)
        hover im.Grayscale("Garaj-Vhod-okno.png")
        focus_mask True
        xalign 0.5 yalign 0.5
        action Jump("storoj_return")
        
    textbutton "Зайти в кооператив" action Jump("enter_coop") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen garage_search_screen():
    textbutton "Проверить" action Jump("check_garage") xalign 0.3 yalign 0.88 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]
    textbutton "Дальше" action Jump("next_garage") xalign 0.7 yalign 0.88 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen garage_unlock_screen():
    textbutton "Отпереть гараж" action Jump("open_garage") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen enter_garage_screen():
    textbutton "Пройти внутрь" action Jump("enter_garage") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen room28_interact():
    imagebutton:
        idle At("plakat.png", glowing_outline) 
        hover im.Grayscale("plakat.png")
        focus_mask True
        action Jump("plakat_talk")
        
    imagebutton:
        idle At("pcbutton.png", glowing_outline)
        hover im.Grayscale("pcbutton.png")
        focus_mask True
        action Jump("try_pc")

    imagebutton:
        idle At("podush.png", glowing_outline)
        hover im.Grayscale("podush.png")
        focus_mask True
        action Jump("podush_talk")

    if not has_drunk_beer:
        textbutton "Пойти на кухню" action Jump("kitchen28") xalign 0.85 yalign 0.92 text_size 40 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen kitchen_interact():
    imagebutton:
        idle At("holopos.png", glowing_outline)
        hover im.Grayscale("holopos.png")
        action Jump("fridge_closed")
        xalign 0.5 yalign 0.5
        focus_mask True
        
    imagebutton:
        idle At("pizza.png", glowing_outline)
        hover im.Grayscale("pizza.png")
        focus_mask True
        action Jump("pizza_talk")
        
    imagebutton:
        idle At("plakat2.png", glowing_outline)
        hover im.Grayscale("plakat2.png")
        focus_mask True
        action Jump("plakat2_talk")

    textbutton "Вернуться в спальню" action Jump("room28_start") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen fridge_closed_screen():
    imagebutton:
        idle At("hol28door.png", glowing_outline)
        hover im.Grayscale("hol28door.png")
        focus_mask True
        xalign 0.5 yalign 0.5
        action Jump("fridge_open")
        
    textbutton "Назад" action Jump("kitchen28") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen fridge_open_screen():
    imagebutton:
        idle At("pivas.png", glowing_outline)
        hover im.Grayscale("pivas.png")
        focus_mask True
        action Jump("take_beer")
        
    imagebutton:
        idle At("musor.png", glowing_outline)
        hover im.Grayscale("musor.png")
        focus_mask True
        action Jump("musor_talk")
        
    textbutton "Назад" action Jump("kitchen28") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen pc_action():
    textbutton "Заняться делом" action Jump("streaming_start") pos (1155, 309) text_size 48 text_color "#ffffff" text_outlines [(4,"#000",0,0)]

screen meat_button():
    textbutton "Мясо" action Jump("stream_sakura") xalign 0.5 yalign 0.82 text_size 70 text_color "#ffffff" text_outlines [(6,"#000",0,0)]

screen inspect_button():
    textbutton "ОСМОТРЕТЬСЯ" action Jump("inspect_pc") xalign 0.5 yalign 0.9 text_size 40 text_color "#ffffff" text_outlines [(4,"#000",0,0)]

screen continue_freak_button():
    textbutton "Продолжить охреневать" action Jump("back_to_room") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen walk_around_button():
    textbutton "Охреневать и ходить по квартире" action Jump("kitchen_08_label") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen kitchen_08_interact():
    imagebutton:
        idle At("zapiska1.png", glowing_outline)
        hover im.Grayscale("zapiska1.png")
        action Jump("read_note")
        xalign 0.5 yalign 0.5
        focus_mask True
        
    if not read_note_first:
        textbutton "Вернуться в комнату" action Jump("room08_with_calendar") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen calendar_interact():
    imagebutton:
        idle At("kalendar1.png", glowing_outline)
        hover im.Grayscale("kalendar1.png")
        action Jump("calendar_step1")
        xalign 0.8 yalign 0.3
        focus_mask True

screen calendar_step3_screen():
    imagebutton idle "kalendar3.png" action Jump("calendar_click") at truecenter
    if calendar_clicks >= 3:
        textbutton "Сдаться" action Jump("surrender_calendar") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen reload_system_screen():
    textbutton "Перезагрузить систему" action Jump("reload_system") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen hol08_fridge_closed_screen():
    imagebutton:
        idle At("hol08door.png", glowing_outline)
        hover im.Grayscale("hol08door.png")
        focus_mask True
        xalign 0.5 yalign 0.5
        action Jump("open_fridge_08")
        
    textbutton "УЙТИ" action Jump("leave_fridge") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen leave_fridge_screen():
    textbutton "УЙТИ" action Jump("leave_fridge") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen room08_interact():
    imagebutton:
        idle At("tumba.png", glowing_outline)
        hover im.Grayscale("tumba.png")
        focus_mask True
        action Jump("tumba_08")
       
    imagebutton:
        idle At("odealo.png", glowing_outline)
        hover im.Grayscale("odealo.png")
        focus_mask True
        action Jump("bed_08")
       
    if not komp_checked:
        imagebutton:
            idle At("komp.png", glowing_outline)
            hover im.Grayscale("komp.png")
            focus_mask True
            action Jump("comp_08")

screen comp_screen():
    textbutton "Включить" action Jump("turn_on_old_pc") xalign 0.5 yalign 0.1 text_size 50 text_color "#ffffff" text_outlines [(5,"#000",0,0)]
    textbutton "Назад" action Jump("room08_interact_label") xalign 0.5 yalign 0.9 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen bed_screen():
    textbutton "Назад" action Jump("room08_interact_label") xalign 0.5 yalign 0.9 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen back_screen():
    textbutton "Назад" action Jump("room08_interact_label") xalign 0.5 yalign 0.9 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen tumba1_screen():
    textbutton "ОТКРЫТЬ" action Jump("open_tumba") xalign 0.5 yalign 0.9 text_size 50 text_color "#ffffff" text_outlines [(5,"#000",0,0)]

screen tumba2_screen():
    textbutton "Проверить" action Jump("check_tumba") xalign 0.5 yalign 0.9 text_size 50 text_color "#ffffff" text_outlines [(5,"#000",0,0)]

screen chapter1_navigation():
    hbox:
        align (0.5, 0.9)
        spacing 50

        # Ларек у шараги — только если есть сотка И нас не ограбили
        if sotka and not robbed_by_nat:
            textbutton "Ларек у шараги":
                action Jump("path_stall")
                text_size 35
                text_color "#ffffff"
                text_hover_color "#ffcc00"
                text_outlines [(2, "#000", 0, 0)]

        # Минимаркет за парком — тоже только если есть деньги
        if sotka and not robbed_by_nat:
            textbutton "Минимаркет за парком":
                action Jump("path_market")
                text_size 35
                text_color "#ffffff"
                text_hover_color "#ffcc00"
                text_outlines [(2, "#000", 0, 0)]

        # Гаражи — зависят только от переменной plan
        if plan:
            textbutton "Гаражи":
                action Jump("path_garages")
                text_size 35
                text_color "#ffffff"
                text_hover_color "#ffcc00"
                text_outlines [(2, "#000", 0, 0)]

screen dalshe_screen():
    textbutton "Дальше" action Return() xalign 0.5 yalign 0.9 text_size 50 text_color "#ffffff" text_outlines [(5,"#000",0,0)]

screen parkmarket_interact():
    imagebutton:
        idle At("parkmarket-door.png", glowing_outline)
        hover im.Grayscale("parkmarket-door.png")
        focus_mask True
        xalign 0.5 yalign 0.5
        action Jump("enter_parkmarket")

screen think_button_screen():
    textbutton "Подумать" action Jump("day1_fail_think") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

screen to_be_continued_screen():
    textbutton "Продолжение следует..." action Jump("chapter1_menu") xalign 0.5 yalign 0.92 text_size 44 text_color "#ffffff" text_outlines [(3,"#000",0,0)]

# Сюжетная логика

label start:    
    scene black
    pause 1.5
    show text "{size=36}{color=#ffffff}{i} С самого детства я понял, что люди — полные кретины. {/i}{/color}{/size}" at Position(xalign=0.5, yalign=0.92) with Dissolve(1.2)
    pause
    show text "{size=36}{color=#ffffff}{i} Нет, серьезно. Им только дай повод во что-то влюбиться или во что-то поверить, и они сами принесут тебе бабки на блюдечке. {/i}{/color}{/size}" at Position(xalign=0.5, yalign=0.92) with Dissolve(1.2)
    pause
    hide text with Dissolve(0.8)    

    scene lenivo with Dissolve(0.8)
    ar "{i}Мать когда-то орала, что я гнию в этой комнате. Что надо на завод, на стройку, «к людям». Тьфу. Видел я этих людей — тупые, злые, смотрят друг на друга как волки.{/i}"
    ar "{i}А я? Я сижу в трусах, почесываю пузо и жду, когда загрузится стрим. Иронично. Стоит мне нажать пару кнопок, запустить эту анимешную девку, и я уже не сорокалетний мужик с одышкой, а «няшная милашка». И ведь ведутся!{/i}"
    show sakuraPC at crt_effect with fade
    ar "{i}Пишут: «Сакура-тян, ты сегодня такая милая!». А Сакура-тян в это время допивает третью банку и заказывает пиццу, а у ног стоит еще ящик фильтрованного.{/i}"
    ar "{i}*звук выпивания из банки*{/i}"
    ar "{i}Совесть? Какая совесть. If челик готов отдать половину зарплаты за то, чтобы виртуальная картинка помахала ему ручкой — это его проблемы. Я им сказку дарю, они мне — жизнь без будильника.{/i}"
    ar "{i}А сегодня большой день. Сегодня я анонсирую свою игру и прогрею всех на нормальные бабки…{/i}"
    scene black with Dissolve(1.0)
    show text "{size=70}{color=#ffffff}Комната жениха{/color}{/size}" at truecenter with dissolve
    pause 1.8
    hide text with dissolve
    jump room28_start

label room28_start:
    scene room28_pc_off 
    call screen room28_interact

label plakat_talk:
    ar "Моя девочка"
    jump room28_start

label podush_talk:
    ar "Жена, которая никогда не откажет"
    jump room28_start

label try_pc:
    if has_drunk_beer:
        jump after_pc_on
    else:
        python:
            refusals = ["Хочу пива", "Пива бы", "Без пива я не работаю", "Пиваса бы поквасить", "Пиво, пиво, пиво..."]
            phrase = renpy.random.choice(refusals)
        ar "[phrase]"
        jump room28_start

label kitchen28:
    scene kitchen28 
    call screen kitchen_interact

label pizza_talk:
    ar "Не помню сколько она уже здесь стоит"
    jump kitchen28
   
label plakat2_talk:
    ar "И кому нужны 3D тян..."
    jump kitchen28

label fridge_closed:
    scene hol28cl 
    call screen fridge_closed_screen

label fridge_open:
    scene hol28op 
    call screen fridge_open_screen

label musor_talk:
    ar "Ну и вонь..."
    jump fridge_open

label take_beer:
    scene black with Dissolve(1.5)
    show text "{size=50}{color=#ffffff}*звук смыва унитаза*{/color}{/size}" at truecenter with dissolve
    pause 2.0
    hide text with dissolve
    scene oldface  with fade
    window hide
    ar "Как же я хорош"
    window hide
    pause 2.5
    $ has_drunk_beer = True
    jump room28_start

label after_pc_on:
    scene room28_pc_on 
    if has_drunk_beer:
        ar "{i}Наконец-то... можно сосредоточиться.{/i}"
    call screen pc_action

label streaming_start:
    scene pc28 
    ar "Ща буит мясо"
    call screen meat_button

label stream_sakura:
    show sakuraPC at crt_effect with Dissolve(0.6)
    ar "Мальчики всем привки, с вами я, ваша любимая Сакура-тян"
    ar "И сегодня я с большими новостями! Я сделала игру! Сама! Своими лапками!"
    ar "Да, да..."
    show onpc2 with fade
    show stream_loop at truecenter
    ar "Я долгое время училась рисовать, писать код, а также очень интересный и романтичный сценарий!"
    show neiroart at crt_effect with Dissolve(0.8)
    pause
    ar "Кроме того, один из персонажей моей новеллы выглядит в точности как я!"
    ar "Предзаказы открыты! Кто задонатит больше пяти тысяч, получит эксклюзивную ветку с..."
    ar "..."
    scene ispug  with vpunch
    pause 1.0
    show black at crt_effect with Dissolve(0.6)
    python:
        chat_lines = [
            ("ПОСМОТРИТЕ НА ПАЛЬЦЫ.", "#ffffff", 48, 0.25, 0.35),
            ("6 ПАЛЬЦЕВ ЛОЛ", "#88ff88", 52, 0.65, 0.25),
            ("У ДВУХ ПЕРСОНАЖЕЙ ПО 6 ПАЛЬЦЕВ", "#ff88ff", 44, 0.35, 0.65),
            ("ГЛЯНЬТЕ НА ЭТУ КРИВУЮ РУКУ", "#88ffff", 50, 0.70, 0.55),
            ("СКАМ!", "#ffff88", 60, 0.20, 0.20),
            ("НАС ПРОГРЕВАЮТ", "#ffaaaa", 46, 0.75, 0.35),
            ("ОТПИСКА", "#aaffff", 55, 0.30, 0.75),
            ("НЕЙРОСЕТКА", "#ffcc88", 42, 0.55, 0.15),
            ("НАС ЗА ЛОХОВ ДЕРЖАТ", "#ccffcc", 48, 0.15, 0.55),
            ("СКАМ!", "#ff8888", 58, 0.80, 0.70)
        ]
        
        renpy.random.shuffle(chat_lines)
        
        for i, (line, color, size, x, y) in enumerate(chat_lines):
            renpy.show("chat_" + str(i), 
                       what=Text("{size=[size]}{color=[color]}[line]{/color}{/size}"), 
                       at_list=[Position(xpos=x, ypos=y), crt_effect])
            renpy.pause(0.4)

    show text "{size=90}{color=#ff4444}{b}НИЧТОЖЕСТВО!{/b}{/color}{/size}" at truecenter with dissolve
    pause 1.5
    scene angry  with vpunch
    ar "Ничтожество?! Я?! Да если бы не я..."
    show sakuraPC at crt_effect with Dissolve(0.5)
    ar "...выключаю стрим, простите нужно бежать..."
    show desktop1 at crt_effect with Dissolve(0.5)
    ar "Тупые вонючие дрочеры! Вы бы вообще дрочили на серый бетон! Я вам сказку строил из говна и палок! Неблагодарные, вонючие кретины!"
    ar "Так... ладно... успокоились... Пишем текст с объяснениями... соберись Аркадий."
    menu:
        "«Котики, я совершила ошибку...»":
            pass
        "«Вы все, суки, заплатите!»":
            pass
        "«Дорогие мои, возникло недоразумение...»":
            pass
    ar "*звуки клацанья*"
    menu:
        "«... я обратилась к художнику и кажется меня надули...»":
            pass
        "«... вы сами будете у меня все отсасывать!»":
            pass
        "«... программа дала сбой при рендере слоёв...»":
            pass
    ar "*звуки клацанья*"
    menu:
        "«...я искренне сожалею, что так получилось. Этого больше не повторится»":
            pass
        "«...я трахну ваших мам, а вы будете смотреть и плакать, как побитые шлюхи»":
            pass
        "«...я всё исправлю в ближайшее время. Я найду ответственных и накажу.»":
            pass
    ar "*звуки клацанья*"
    menu:
        "«Художник либо ошибся, либо я была обманута и я жертва как и вы. Это недоразумение которое нужно устранить»":
            pass
        "«Я накормлю вас своим дерьмом. Потом вы сожрете дерьмо, оставшееся от дерьма, которое я заставил вас схавать!»":
            pass
        "«Давайте забудем этот кошмар и начнем с чистого листа.»":
            pass
    ar "..."
    ar "... но в любом случае..."
    pause 1.0
    show onpc2 with fade
    show stream_loop at truecenter
    scene onpc2 at drunk, old_film_light
    ar "... вы даже не догадывались… что всё это время донатили сорокалетнему мужику! Тупые! Вонючие! Дрочеры! Уроды!"
    ar "Ахахахах"
    ar "Лохи"
    ar "Я ваших мамок драл!"
    scene room28_pc_on  with Dissolve(0.7)
    ar "Всё… Свобода. Завтра… высплюсь и… завтра со всем... ик... разберусь. И всё будет..."
    scene batya  with fade
    ar "...нармальна."
    window hide
    pause 2.2
    scene room28_pc_on  with Dissolve(0.8)
    pause 0.5
   
    scene room08  with vpunch
    pause 0.2
    scene room28_pc_on  with vpunch
    pause 0.2
    scene room08 at time_shake, old_film_light
    pause 0.5
    scene room28_pc_on at time_shake, old_film_light
    pause 0.5
    scene room08  with Dissolve(1.0)
    ar "Ч-что?.."
    ar "Какого хрена? Где моя квартира? Почему тут так чисто?"
    ar "Мой комп? Где мои подписчики?"
    call screen inspect_button

label inspect_pc:
    scene old_pc  with fade
    ar "Вместо моего мощнейшего компа здесь почему-то стоит это старье..."
    ar "Черт, это же мой комп! Мой старый комп!"
    ar "..."
    ar "Какого хрена здесь происходит?!"
    call screen continue_freak_button

label back_to_room:
    scene room08  with fade
    ar "Где мои девочки?! Пропали все мои драгоценные аниме-фигурки, все мои постеры… Пропало всё!"
    ar "Это мне снится… Это всё мне снится. Жесткий приход. Может, в пиво что-то подмешали? Горький пранк от хейтеров?"
    call screen walk_around_button

label kitchen_08_label:
    scene kitchen_08 
    call screen kitchen_08_interact

label read_note:
    show zapiska1 at zoom_in
    pause 0.5
    hide zapiska1
    show zapiska2 at truecenter
    if read_note_first:
        ar "«Аркаша, мы уехали на море. Ты мог бы поехать с нами и подышать свежим воздухом, но ты предпочел свой комп... Котлеты в холодильнике, разогрей. И не забудь полить цветы»."
        ar "Мама?! Жива?.. На море... цветы… мама… у меня даже кактус сдох от перегара..."
        $ read_note_first = False
    pause
    hide zapiska2
    call screen kitchen_08_interact

label room08_with_calendar:
    scene room08  with fade
    call screen calendar_interact

label calendar_step1:
    show kalendar2 at truecenter
    pause 0.1
    show kalendar3 at truecenter
    call screen calendar_step3_screen

label calendar_click:
    $ calendar_clicks += 1
    show kalendar3_copy at random_fall
    pause 0.8
    if calendar_clicks <= 3:
        if calendar_clicks == 1:
            ar "Какого хрена"
        elif calendar_clicks == 2:
            ar "Что за черт?"
        elif calendar_clicks == 3:
            ar "Чего епта"
    hide kalendar3_copy
    call screen calendar_step3_screen

label surrender_calendar:
    scene room08  with fade
    ar "Так... ладно... нихрена не понимаю... Мне нужно умыться."
    scene black with fade
    show text "{size=50}{color=#ffffff}*звук смыва унитаза*{/color}{/size}" at truecenter with dissolve
    pause 2.0
    hide text with dissolve
    scene black with fade
    show text "{size=50}{color=#ffffff}*звуки охреневания*{/color}{/size}" at truecenter with dissolve
    pause 2.0
    hide text with dissolve
    scene face  with fade
    ar "Твою мать! Это че за рей трейсинг пять? Почему я выгляжу так, словно меня через нейросетку прогнали?!"
    scene look_at_hands  with fade
    ar "Так, спокойно. Аркаша, это просто... очень. Суровое. Похмелье."
    scene sitting  with fade
    ar "Галлюцинация на почве отказа печени. Мозг сбоит, выдает картинки из юности. Надо просто... просто бахнуть холодного. Перезагрузить систему."
    call screen reload_system_screen

label reload_system:
    scene hol08_closed  with fade
    ar "Пива... срочно..."
    call screen hol08_fridge_closed_screen

label open_fridge_08:
    scene hol08_open 
    ar "Ну конечно..."
    ar "Ни единой баночки. Мать всегда умела превратить холодильник в храм ЗОЖа."
    ar "Горло горит так, будто я вчера не пиво пил, а серную кислоту."
    call screen leave_fridge_screen

label leave_fridge:
    scene sitting  with fade
    ar "Так... ладно. Это просто очень-очень серьезное похмелье."
    ar "Нужно найти что-нибудь выпить."
    ar "Где-нибудь..."
    ar "Ладно..."
    jump room08_interact_label

label room08_interact_label:
    scene room08  with fade
    call screen room08_interact

label comp_08:
    scene old_pc  with fade
    call screen comp_screen

label turn_on_old_pc:
    $ komp_checked = True
    scene old_pc2  with fade
    ar "Ну и старье..."
    call screen back_screen

label bed_08:
    scene bed  with fade
    ar "Так чисто... даже неприятно как-то"
    call screen bed_screen

label tumba_08:
    scene tumba1  with fade
    call screen tumba1_screen

label open_tumba:
    scene tumba2  with fade
    ar "Отлично..."
    call screen tumba2_screen

label check_tumba:
    show sotka at truecenter
    ar "Всего сотка... ну может на что-то и хватит."
    $ sotka = True
    jump chapter_1_start

# --- ГЛАВА 1: ПЕРЕХОД ---
label chapter_1_start:
    scene black with fade
    pause 1.0
    
    scene dvorka with Dissolve(2.0)
    
    nar "{color=#000000}На улице — сентябрьское солнце, запах прелой листвы и бензина. В этом запахе было что-то одновременно тревожное и уютное, напоминающее о начале учебного года и об окончании каникул. {/color}"
    
    ar "Черт... Здесь же был КБ... Или... Его же тогда еще не построили. Уже не помню, когда я ходил куда-то дальше двора..."
    ar "Ну же, мозг, выдай лог... Где тут ближайшая точка сохранения? Куда я бегал, когда горели трубы?"

    show text "{size=80}{color=#ffffff}{b}ГЛАВА 1: Путь к жидкому спасению{/b}{/color}{/size}" at truecenter with Dissolve(1.5)
    pause 2.5
    hide text with dissolve

    ar "Так, ладно. Раз уж я застрял в этом «ретро-аддоне», надо найти заправку. Мозг требует хмеля, иначе я точно окончательно сойду с ума."

    jump chapter1_menu

label chapter1_menu:
    if not plan and (not sotka or robbed_by_nat):
        jump day1_fail_start
    call screen chapter1_navigation    

label path_stall:
    ar "Там точка проверенная. Продадут даже мертвому, если у него есть десятка в кулаке."

    scene black with Dissolve(1.0)
    show text "{size=36}{color=#ffffff}{i}Пока я шел, я заметил, что город выглядит иначе. Он не такой, каким я его помню. Он стал словно одновременно и чище, и беднее — меньше рекламы, меньше лоска, меньше суетливого блеска. Но от этой чистоты и бедности веяло чем-то, чего я давно не чувствовал...{/i}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 0.5

    scene dvor1 with Dissolve(1.2)
    nar "{color=#000000}Я шел дворами. Такими одинаковыми.{/color}"
    nar "{color=#000000}И, вроде бы, всё выглядит так знакомо. Но одновременно с этим...{/color}"
    nar "{color=#000000}Всё выглядит совсем иначе.{/color}"

    scene dvor2 with Dissolve(1.2)
    nar "{color=#000000}Эти одинаковые дворы, так похожие друг на друга.{/color}"
    nar "{color=#000000}Словно кто-то ленивый просто скопировал и вставил один и тот же ассет, чтобы заполнить пустоту за пределами карты.{/color}"
    nar "{color=#000000}Но при этом... всё это вызывает странное чувство.{/color}"
    nar "{color=#000000}Кирпич слишком чистый, асфальт слишком грязный.{/color}"
    nar "{color=#000000}Не знаю, как назвать это ощущение, когда смотришь на свою фотографию в молодости и сам себя не узнаёшь.{/color}"
    nar "{color=#000000}Или когда читаешь свои старые переписки, где писал как «аффтар выпий йаду и убей сибя апстену» и ловишь лютый кринж...{/color}"
    nar "{color=#000000}Не хочется верить, что это на самом деле.{/color}"

    scene black with Dissolve(1.0)
    show text "{size=40}{color=#ffffff}Наконец-то я дошел до ларька.{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve

    jump larek_arrival


label larek_arrival:
    scene larek with Dissolve(1.2)
    ar "Вот она. Капсула времени."
    nar "{color=#000000}Прямоугольная металлическая коробка, обшитая выцветшим профнастилом, который местами пошел ржавчиной. Над окном выдачи — козырек, заляпанный дождевыми потеками. Пережиток эпохи. Сейчас такой хрен найдешь.{/color}"
    ar "(про себя) Ладно. Купить что-нибудь выпить и свалить отсюда, пока какой-нибудь черт из общаги не подвалил."

    nar "{color=#000000}Я подошел к ларьку немного ближе. Очереди особо не было, всего одна студентка.{/color}"
    nar "{color=#000000}Подойдя еще немного ближе, я заметил, что она о чем-то яростно спорит с продавцом.{/color}"

    scene larek_sveta with Dissolve(0.8)

    sveta "(кричит) Да мне плевать на ваши правила! Мне девятнадцать!"
    sveta "Какой паспорт? С чего мне с собой его носить?"
    sveta "Слушай сюда... ты..."

    nar "{color=#000000}Завидев подходящего меня, она замолчала.{/color}"

    scene larek_sveta2 with Dissolve(0.6)

    ar "(про себя) У меня нет времени слушать эту хрень."

    ar "Дай-ка я протиснусь, у меня тут срочное дело. Тебе все равно не продадут... Эй, дайте-ка мне пивка..."

    nar "{color=#000000}Я начал обходить её.{/color}"

    sveta "Куда попёр?! В очередь встань, задрот!"

    nar "{color=#000000}Она толкнула меня в плечо.{/color}"

    scene black with Dissolve(0.5)
    show text "{size=36}{color=#ffffff}{i}Толчок был слабый.{/i}{/color}{/size}" at truecenter with dissolve
    pause 1.0
    hide text with dissolve
    show text "{size=36}{color=#ffffff}{i}Но я оступился.{/i}{/color}{/size}" at truecenter with dissolve
    pause 1.0
    hide text with dissolve
    show text "{size=36}{color=#ffffff}{i}Гребаный бордюр у самого ларька. Кто придумал строить именно так?{/i}{/color}{/size}" at truecenter with dissolve
    pause 1.0
    hide text with dissolve
    show text "{size=36}{color=#ffffff}{i}Я бы их всех засудил к чертовой матери.{/i}{/color}{/size}" at truecenter with dissolve
    pause 1.0
    hide text with dissolve

    jump larek_fall


label larek_fall:
    scene upal1 with vpunch
    ar "Черт!"

    scene upal2
    pause 0.15
    scene upal3

    ar "Стой! Сука..."

    nar "{color=#000000}Я смотрел вслед улетающей на ветру сотке, лежа на земле. За спиной слышал, как студентка заливается смехом.{/color}"

    scene upal4 at creep_zoom_low with Dissolve(1.0)
    ar "Очень неприятным смехом..."

    $ sotka = False

    scene black with Dissolve(0.8)
    show text "{size=40}{color=#ffffff}Я встал и отряхнулся.{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve

    jump larek_offer


label larek_offer:
    scene larek1 with Dissolve(1.0)
    show sveta idle at truecenter with Dissolve(0.5)

    sveta "Ой... Карма в действии. Теперь ты такой же бесправный, как и я. Ни денег, ни выпивки. Добро пожаловать в мой ад."
    ar "(зло) Тебе весело? Это были последние деньги."
    sveta "(задумчиво закусывает губу, в её глазах мелькает азарт) Слушай... Давай ты купишь мне банку «Отвертки» и разопьем на двоих? Мне всё равно на экзамен нужно, а быстро я не пью, вот ты и допьешь за мной."

    menu:
        "«Ладно... Всё лучше, чем трезвым на этот цирк смотреть».":
            jump larek_drink_yes

        "«Сама травись своей сивухой, шмара».":
            jump larek_drink_no


label larek_drink_no:
    $ sveta_relation -= 1
    sveta "Ну и вали отсюда, задрот вонючий."

    scene dvorka with Dissolve(1.5)
    ar "Ну и черт с тобой. Обойдусь как-нибудь."

    jump chapter1_menu


label larek_drink_yes:
    scene black with Dissolve(0.8)
    show text "{size=40}{color=#ffffff}«Банку отвертки, пожалуйста».{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve

    scene larek1 with Dissolve(0.6)
    show sveta otv1 at truecenter with Dissolve(0.4)
    pause 0.3
    show sveta drink at truecenter
    pause 0.5
    show sveta otv2 at truecenter

    sveta "Другое дело... Этот гребаный экзамен."

    nar "{color=#000000}Все это время она держала в руках сигарету и только сейчас её прикурила, бросив при этом свою сумку на землю.{/color}"

    show sveta smoke at truecenter with Dissolve(0.3)

    sveta "Знаешь что? К черту макроэкономику. Я не готова. Я всю ночь учила, а в голове — каша из графиков и желания сдохнуть. Я не пойду."
    ar "Дай глоточек..."
    sveta "Пересдам. Или нет... Да и пофиг как-то, знаешь..."
    ar "Ты уже почти половину выпила..."

    show sveta look at truecenter with Dissolve(0.4)

    sveta "Знаешь что? Пойдем отсюда. Погуляем? Город сегодня такой... серый. Ему не хватает компании."

    menu:
        "«Ладно. Гулять так гулять»." :
            jump larek_walk_yes

        "«Лучше иди на экзамен. Серьезно»." :
            jump larek_exam_push


# --- СВЕТА: ПОДДЕРЖАТЬ БУНТ (ПРОГУЛКА) ---
label larek_walk_yes:
    ar "Ладно. Гулять так гулять."

    show sveta happy at truecenter with Dissolve(0.4)

    sveta "(сияет) Вот это разговор! Жду здесь. Не вздумай сбежать, я тебя из-под земли достану!"

    hide sveta with Dissolve(0.6)
    pause 0.3

    scene black with Dissolve(1.2)
    show text "{size=44}{color=#ffffff}{i}Five minutes later...{/i}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 0.5

    $ renpy.movie_cutscene("sveta.webm")

    jump sveta_city_walk


# =============================================================================
# ПРОГУЛКА СО СВЕТОЙ ПО ГОРОДУ
# =============================================================================
label sveta_city_walk:
    scene sveta_city1 with Dissolve(1.2)

    nar "{color=#000000}Мы купили еще немного отвертки и отправились гулять по городу.{/color}"
    nar "{color=#000000}Я удивился, когда она предложила взять сразу по две, чтобы потом не пришлось бегать в магазин.{/color}"
    nar "{color=#000000}Студентку звали Света. Она рассказала, что её отец работает в обувном магазине, мать — домохозяйка, а она сама никогда особо не фанатела от учебы и что делает это всё просто потому, что нужно.{/color}"
    nar "{color=#000000}Но её мечта — стать певицей.{/color}"

    scene sveta_city2 with Dissolve(1.0)

    nar "{color=#000000}Я наконец-то почувствовал химозный и приторно сладкий вкус цитрусовой слабоалкоголки.{/color}"
    nar "{color=#000000}Такой сладкий.{/color}"
    nar "{color=#000000}Такой химозный.{/color}"
    nar "{color=#000000}Такой желанный.{/color}"

    $ alcohol += 1

    nar "{color=#000000}Такое ощущение, что голова сразу же прояснилась.{/color}"

    scene city with Dissolve(1.0)
    show sveta smoke at truecenter with Dissolve(0.5)

    svet "(щурится на солнце) Хорошо-то как. А могла бы сейчас потеть над билетом номер двенадцать... "
    svet "Знаешь, я его всю ночь зубрила, а сейчас даже название темы не вспомню. И плевать."
    ar "А не боишься, что завтра препод тебя на порог не пустит? Третье сентября — день суровый."
    sveta "(равнодушно) Да ладно тебе. Третье сентября — это просто день, такой же, как и вчера, и такой же, как и завтра... какая разница? Мать опять с утра будет ворчать, что я чайник не выключила, в плеере будет играть та же кассета... У нас в городе вообще время — это всё кисель."
    ar "(про себя) «Кисель» — это мягко сказано. Ты даже не представляешь, что завтра этот кисель застынет заново."

    show sveta look at truecenter with Dissolve(0.4)

    svet "Знаешь что? Я хочу сказать, что ты не такой и глупый, как показался на первый взгляд."
    ar "А я показался глупым?"

    show sveta happy at truecenter with Dissolve(0.2)

    show sveta happy at truecenter:
        ease 0.07 xoffset -4
        ease 0.07 xoffset 4
        ease 0.07 xoffset -3
        ease 0.07 xoffset 3
        ease 0.07 xoffset 0
        repeat 3

    svet "(засмеялась) Видел бы ты свое лицо, когда твоя сотка гуляла по ветру."

    show sveta look at truecenter with Dissolve(0.3)

    svet "Но тебе повезло, что ты встретил меня."
    ar "Да, не знаю, что бы я без тебя делал."

    nar "{color=#000000}Вдруг она схватила меня за руку. Я почувствовал легкую дрожь по всему телу.{/color}"

    scene sveta_city3 with Dissolve(0.8)

    svet "Пойдем, кое-что покажу."

    nar "{color=#000000}На улице уже вечерело. Студентка очень уверенно куда-то тянула меня за руку.{/color}"
    nar "{color=#000000}А я только и мог думать об этой самой руке. Как будто это прикосновение — то, чего мне не хватало всю жизнь.{/color}"

    scene black with Dissolve(1.0)
    show text "{size=60}{color=#ffffff}{b}Не хватало всю жизнь{/b}{/color}{/size}" at truecenter with Dissolve(1.5)
    pause
    hide text with dissolve
    pause 0.5

    scene sveta_city4 with Dissolve(1.2)

    svet "(останавливается у входа, глаза горят) Видишь это место? Сейчас тут крутят дешевое техно для гопников. Но когда-нибудь... когда-нибудь я буду собирать такие залы. Полные залы. Люди будут орать мое имя, а не спрашивать паспорт у ларька. У меня голос есть, Аркаша. Настоящий. А не эта вся экономическая муть..."

    menu:
        "«Собирать полные залы — это не только про голос»." :
            jump sveta_club_brand

        "«А знаешь, я верю»." :
            jump sveta_club_believe

        "«А ты не думала, что самое счастливое время — это сейчас?»" :
            jump sveta_club_now


# --- КЛУБ: ЦИНИЧНЫЙ ОТВЕТ ---
label sveta_club_brand:
    ar "Собирать полные залы — это не только про голос. Это про умение продавать себя."
    ar "Через двадцать лет люди будут смотреть не на твой вокал, а на охваты в соцсетях."
    ar "Ты готова стать брендом, а не певицей?"
    svet "(сначала хмурится, потом горько усмехается) Охваты? Какие еще охваты? Ты говоришь как мой препод по экономике, только еще зануднее." 
    svet "Я не хочу быть брендом, Аркаша. Я хочу, чтобы, когда я пела, у людей в первом ряду кости вибрировали." 
    svet "А «продавать себя»..." 
    svet "Я уже сейчас этим занимаюсь, уговаривая эту тетку в ларьке продать мне выпивку. Вывезу как-нибудь."
    jump sveta_walk_final


# --- КЛУБ: ПОДДЕРЖАТЬ МЕЧТУ ---
label sveta_club_believe:
    ar "А знаешь, я верю. У тебя в глазах сейчас столько огня, что можно этот клуб спалить к чертям и построить новый, чисто под твой райдер."
    ar "Главное — не дай этому городу себя сожрать раньше, чем ты запишешь первый альбом."
    svet "(её взгляд на мгновение теплеет, она искренне улыбается) Ого... Не ожидала от тебя. Ты первый, кто не сказал мне «найди нормальную работу»."
    svet "Даже мать считает, что мои песни — это просто способ не мыть посуду."
    svet "Слушай, Аркаш... Если я реально выстрелю, я тебя на первый концерт в VIP-ложу посажу."
    svet "Будешь там сидеть, важный такой, с бесплатным пивом."
    ar "С бесплатным пивом я и на концерт Инстасоски схожу."
    svet "Инста... что? (засмеялась)"
    ar "Да это я так. Но рад, что я тебя развеселил."
    jump sveta_walk_final


# --- КЛУБ: ФИЛОСОФСКИЙ ОТВЕТ ---
label sveta_club_now:
    ar "Полные залы — это круто. Но ты не думала, что самое счастливое время — это как раз сейчас?"
    ar "Пока ты еще никто, пока ты стоишь у этого облезлого клуба с бутылкой дряни в руках и вся жизнь кажется бесконечным «завтра», которое никогда не испортится?"
    svet "(задумчиво смотрит на афишу) Странный ты. «Завтра не испортится»... Мне иногда кажется, что оно уже испортилось, так и не наступив."
    svet "Как и этот клуб, и этот ларёк — это декорации, которые просто перекрашивают раз в год."
    svet "Но если это «счастливое время», то у меня плохие новости для человечества."
    jump sveta_walk_final


# --- ФИНАЛ ПРОГУЛКИ: ПРОВОДЫ И ОСТАНОВКА ---
label sveta_walk_final:
    scene sveta_city5 with Dissolve(1.2)

    nar "{color=#000000}Мы гуляли дотемна. Света рассказывала мне о своих планах на будущее, о том, как однажды совершенно точно станет величайшей поп-певицей современности.{/color}"
    nar "{color=#000000}А я просто кивал и соглашался со всем. Отвертка, несмотря на свой ужасный вкус, довольно быстро меня расслабила, и желания вести споры совсем не было.{/color}"
    nar "{color=#000000}Тем более я уже понял, что характер у неё довольно резкий и вывести её из себя очень легко.{/color}"

    scene sveta_bus with Dissolve(1.2)

    nar "{color=#000000}Я проводил её до остановки, она попрощалась и запрыгнула в автобус. А я улыбался и махал ей рукой, как какой-то идиот.{/color}"
    nar "{color=#000000}Автобус уехал, и я еще некоторое время смотрел ему вслед.{/color}"

    scene sveta_bus2 with Dissolve(1.0)

    $ sveta_relation += 2

    ar "А этот вечер был очень даже ничего..."
    ar "А теперь пора домой."
    ar "Надеюсь, когда я просплюсь, то вернусь к своей прекрасной жизни..."

    nar "{color=#000000}Я развернулся и направился в сторону дома.{/color}"

    scene ostanovka with Dissolve(1.0)

    nar "{color=#000000}Как вдруг чуть не столкнулся с девушкой, которая стояла сзади меня на остановке.{/color}"

    show ang1 at truecenter with Dissolve(0.6)

    ar "(замедляет шаг) Ой... оторожн.. тихо..."

    nar "{color=#000000}Она медленно повернула голову. На её лице — спокойная, едва заметная улыбка. Она не смотрит на меня не как на прохожего — она смотрит прямо в мою сорокалетнюю, прокуренную душу...{/color}"

    ar "Слушай, ты... Мы... Я тебя где-то видел?"

    nar "{color=#000000}Тишина. Только гул машин и шум ветра. Она молчит. Она просто продолжает улыбаться, и в этой улыбке нет ни капли тепла.{/color}"

    ar "Ну, чего молчишь? Язык проглотила? Или ты тоже — часть «праздничного обновления» к третьему сентября?"

    nar "{color=#000000}Я сделал шаг к ней, протягивая руку, но остановился. От неё веет холодом, как от открытого холодильника в морге. Странное чувство — мне кажется, что если я коснусь её, то пальцы просто пройдут сквозь пиксели.{/color}"

    ar "(отступая) Ладно... Принято. Ты у нас «загадочный NPC». Понял. Больше не лезу."

    hide ang1 with Dissolve(0.5)

    nar "{color=#000000}Я обошёл её по широкой дуге и продолжил путь.{/color}"
    nar "{color=#000000}Даже когда я оказался у неё за спиной, то чувствовал её взгляд на своём затылке.{/color}"

    ar "(тихо) Черт... Странная мадам... ладно."

    $ day1_last_success = "sveta"
    jump day1_apartment_reflection


# --- СВЕТА: НАСТАВИТЬ НА ПУТЬ ИСТИННЫЙ (ЭКЗАМЕН) ---
label larek_exam_push:
    ar "Лучше иди на экзамен. Серьезно. Ты всю ночь учила. Не сдать сейчас и пойти на пересдачу — это опыт. А просто прогулять — это трусость."

    show sveta angry at truecenter with Dissolve(0.3)

    sveta "Что? Ты сейчас серьезно? Я думала, ты нормальный, а ты... ты такой же, как моя мать. «Надо, Светочка, надо»!"
    sveta "Знаешь что?!"

    show sveta bottle off1 at truecenter with vpunch
    pause 1.0
    show sveta bottle off2 at truecenter

    nar "{color=#000000}Она вылила остаток содержимого бутылки.{/color}"

    sveta "Пошел ты..."

    nar "{color=#000000}В её выражении лица читалось только презрение.{/color}"

    show sveta bottle drop1 at truecenter
    pause 0.15
    show sveta bottle drop2 at truecenter
    pause 0.12
    show sveta bottle drop3 at truecenter
    pause 0.4

    show sveta bottle drop3 at truecenter:
        linear 0.6 xoffset -1400 alpha 0.0
    pause 0.7
    hide sveta

    nar "{color=#000000}Она ушла. Яростно.{/color}"
    nar "{color=#000000}Оставив меня без выпивки.{/color}"

    $ sveta_relation -= 1

    scene black with Dissolve(1.2)
    pause 0.8

    scene dvorka with Dissolve(1.5)
    ar "Ну и катись... Отлично, Аркадий. Ни денег, ни пива, ни компании. Мастер переговоров."

    jump chapter1_menu

# =============================================================================
# ЛОКАЦИЯ: МИНИМАРКЕТ ЗА ПАРКОМ
# =============================================================================
label path_market:
    ar "Идти прилично, зато через парк. Там тень, прохладно. Может, хоть голову отпустит. Главное — на быдланов не нарваться..."
    ar "Там в ларьке выбор не очень, но думаю парочка пива там точно найдется. И будет замечательно если оно будет еще и холодное."

    scene black with Dissolve(1.0)
    show text "{size=36}{color=#ffffff}{i}Пока я шел, я заметил, что город выглядит иначе. Он не такой, каким я его помню. Он стал словно одновременно и чище, и беднее — меньше рекламы, меньше лоска, меньше суетливого блеска. Но от этой чистоты и бедности веяло чем-то, чего я давно не чувствовал...{/i}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 0.5

    scene park with Dissolve(1.2)
    ar "Да... это тот самый парк..."
    ar "Я сюда в последний раз… я сюда в последний раз лет 15 назад заходил."
    ar "Отлить."
    ar "Сейчас и половины этого парка нет. Часть ушла под строительство церкви, часть под новый ЖК «Перовоский парк»."
    ar "А сейчас — это просто парк."

    scene park2 with Dissolve(1.0)
    ar "Парк с детскими площадками и этими идиотскими пластиковыми горками."

    scene park3 with Dissolve(1.0)
    ar "Со старыми скамейками и старыми памятниками."

    scene park4 with Dissolve(1.0)
    ar "С мостиком, на котором каждую субботу фоткались женихи с невестами."

    scene black with Dissolve(1.2)
    show text "{size=36}{color=#ffffff}{i}Я шел и вертел головой, рассматривая то, чего не видел, кажется, целую жизнь. От окружения на меня накатила одновременно и ностальгия и какая-то грусть. Какая же глупость.{/i}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 0.3
    show text "{size=36}{color=#ffffff}{i}Я так вертел головой, что не заметил, что с кем-то столкнулся.{/i}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 0.5

    # Столкновение
    scene park with flash
    show nataha_serious at truecenter with Dissolve(0.3)

    nat "Не поняла..."
    nat "Это кто тут такой нарядный нарисовался?"
    nat "Слыш пацан, ты не слишком ли дерзкий мне путь преграждать?"
    nat "Это косяк вообще-то. Исправлять будем?"
    nat "Мелочь на общее дело есть? Или карманы проверить?"

    ar "(про себя) Нда... Симуляция подкинула гоп-стоп ивент?"

    menu:
        "Девочка, я таких как ты на стримах до слез доводил.":
            jump park_choice_1

        "Слышь, малая, ты хоть знаешь, с кем говоришь?":
            jump park_choice_2

        "Слушай, у меня правда плохой день. Давай просто разойдемся.":
            jump park_choice_3


# --- ИСХОД 1 ---
label park_choice_1:
    nat "Слышь, ты че несешь? На каких стрёмах? Ты че, перекурил?"
    
    hide nataha_serious
    show nataha_grab at truecenter with flash
    show nataha_grab at truecenter:
        yoffset 0
        linear 0.18 yoffset 55
        linear 0.10 yoffset 25
        linear 0.08 yoffset 45
    pause 0.6
    
    hide nataha_grab
    show nataha_koshel at truecenter with flash
    
    nar "{color=#000000}Она делает резкий выпад. Я, еще не привыкший к своему новому-старому телу, не успел среагировать. Гопница ловко выхватила кошелек прямо из моей руки.{/color}"
    nat "О, сотка. Нормально. Будет на что вечер скрасить. Свободен, философ. И радуйся, что я сегодня добрая."
    
    hide nataha_koshel
    show nataha_serious at truecenter with Dissolve(0.3)
    
    menu:
        "Удивленно смотреть ей вслед.":
            ar "Эээ..."
            $ sotka = False
            $ robbed_by_nat = True
            $ nat_relation -= 1                    
            hide nataha_serious with Dissolve(0.5)
            jump park_return_after_robbery

        "Попытаться вернуть кошелек.":
            ar "Слыш ты не охренела?"
            nar "{color=#000000}Я схватил ее за плечо.{/color}"
            
            hide nataha_serious
            show nataha_grab at truecenter with flash
            pause 0.5
            
            hide nataha_grab
            show nataha_hit at truecenter with flash
            show nataha_hit at truecenter:
                zoom 1.0
                linear 0.14 zoom 1.55
                linear 0.09 zoom 1.38
                linear 0.10 zoom 1.48
            with hpunch
            
            pause 0.3
            
            $ sotka = False
            $ robbed_by_nat = True
            $ nat_relation -= 1
            
            scene black with flash
            nat "Я сказала свободен."
            
            menu:
                "Бля...":
                    jump park_return_after_robbery
                "Помогите...":
                    jump park_return_after_robbery


# --- ИСХОД 2 ---
label park_choice_2:
    nat "Ты кого «малой» назвал, задрот?!"
    
    hide nataha_serious
    show nataha_grab at truecenter with flash
    pause 0.5
    
    hide nataha_grab
    show nataha_hit at truecenter with flash
    show nataha_hit at truecenter:
        zoom 1.0
        linear 0.14 zoom 1.55
        linear 0.09 zoom 1.38
        linear 0.10 zoom 1.48
    with hpunch
    
    pause 0.3
    
    $ sotka = False
    $ robbed_by_nat = True
    $ nat_relation -= 1
    
    scene black with flash
    nat "(сплевывает на землю) Еще один «авторитет» нашелся. Валяйся тут, думай о жизни."
    
    hide nataha_hit
    show nataha_koshel at truecenter:
        float_woozy
    with Dissolve(0.4)
    
    nat "Опа... соточка. Это я забираю. За твою дерзость."
    nat "Еще раз тебя здесь увижу — будет плохо. Понял меня?"
    
    hide nataha_koshel with Dissolve(0.8)
    
    menu:
        "Бля...":
            jump park_return_after_robbery
        "Помогите...":
            jump park_return_after_robbery


# --- ИСХОД 3 (МИРНЫЙ) ---
label park_choice_3:
    nat "(прищуривается, медленно обходит меня кругом) Ого... Какой вежливый. И глаза такие... как будто ты реально только что из дурки сбежал. Или с похорон."
    ar "Почти. С собственных."
    hide nataha_serious
    show nataha_idle at truecenter with Dissolve(0.4)
    nat "(усмехается) Ладно, живи, странный. Но за проход по моей территории всё равно придется платить. Считай, что сегодня — в кредит. Как звать-то тебя, «жертва похмелья»?"
         
    ar "Аркадий. Хотя сейчас я в этом уже не уверен."
    nat "Ну а я Натаха. Запомни, Аркаша. Еще раз увижу таким кислым — точно обберу."

    menu:
        "Раз всё равно платить за проход... Может, выпьешь со мной? За компанию.":
            jump park_invite_drink

        "Понял. Пойду я за «лекарством».":
            jump park_go_alone


# --- НАТАХА СОГЛАШАЕТСЯ ВЫПИТЬ ---
label park_invite_drink:
    hide nataha_idle
    show nataha_think at truecenter with Dissolve(0.4)
    
    nataha "(вскидывает брови, искренне удивлена) Со мной? Слышь, ты либо очень смелый, либо реально перегрелся. Обычно пацаны от меня в другую сторону дворами щемятся."
    ar "Мне сегодня терять уже нечего. А пить в одиночестве — первый признак алкоголизма. Даже в галлюцинации."
    
    hide nataha_think
    show nataha_ok at truecenter with Dissolve(0.3)
    
    nataha "«Галлюцинации»... Ладно, задвигаешь красиво. Давай, Аркаша, неси свой пивас. Если не сивуха какая-то — посидим, потрём за жизнь."

    nar "{color=#000000}Она похлопала меня по плечу.{/color}"
    
    hide nataha_ok
    show nataha_idle at truecenter with Dissolve(0.3)

    nataha "Но если через пять минут тебя не будет — найду и кошелек точно заберу. Дуй давай!"  
        
    ar "Щас сбегаю."
    
    $ nat_drinks_with_us = True    
    
    scene black with Dissolve(1.0)
    
    jump parkmarket_location


# --- ИДЕМ ОДИН ---
label park_go_alone:
    hide nataha_idle with Dissolve(0.5)
    
    scene black with Dissolve(1.0)
    
    jump parkmarket_location


# =============================================================================
# ЛОКАЦИЯ: ПАРКМАРКЕТ — ЭКСТЕРЬЕР
# =============================================================================
label parkmarket_location:
    scene parkmarket with Dissolve(1.2)
    call screen parkmarket_interact

label enter_parkmarket:
    scene inmagaz with Dissolve(0.8)
    
    ar "В магазине был большой выбор и очень неприветливая продавщица. Я взял две двушки и черный пакет-майку с логотипом BMW, после чего ретировался к выходу."
    ar "Как можно быстрее, чтобы не спугнуть удачу."
    ar "Кажется я не пил пиво целую вечность."
    
    jump after_market_exit


# =============================================================================
# ПОСЛЕ ВЫХОДА ИЗ МАГАЗИНА — СЦЕНА С ТАИНСТВЕННОЙ ДЕВУШКОЙ
# =============================================================================
label after_market_exit:
    scene ostapark with Dissolve(1.2)
    
    nar "{color=#000000}Я вышел из магазина и направился назад к парку.{/color}"
    ar "Я всё ещё не могу узнать этот город..."
    
    nar "{color=#000000}Вдруг, у скамьи на остановке, я заметил девушку.{/color}"
    
    show ang1 at truecenter with Dissolve(0.6)
    
    ar "(замедляет шаг) Э-эй... Девушка?"
    
    nar "{color=#000000}Она медленно повернула голову. На её лице — спокойная, едва заметная улыбка. Она не смотрит на меня не как на прохожего — она смотрит прямо в мою сорокалетнюю, прокуренную душу...{/color}"
    
    ar "Слушай, ты... Мы... Я тебя где-то видел?"
    
    nar "{color=#000000}Тишина. Только гул машин и шум ветра. Она молчит. Она просто продолжает улыбаться, и в этой улыбке нет ни капли тепла.{/color}"
    
    ar "Ну, чего молчишь? Язык проглотила? Или ты тоже — часть «праздничного обновления» к третьему сентября?"
    
    nar "{color=#000000}Я сделал шаг к ней, протягивая руку, но остановился. От неё веет холодом, как от открытого холодильника в морге. Странное чувство — мне кажется, что если я коснусь её, то пальцы просто пройдут сквозь пиксели.{/color}"
    
    ar "(отступая) Ладно... Принято. Ты у нас «загадочный NPC». Понял. Больше не лезу."
    
    hide ang1 with Dissolve(0.5)
    
    nar "{color=#000000}Я обошёл её по широкой дуге и продолжил путь.{/color}"
    nar "{color=#000000}Даже когда я оказался у неё за спиной, то чувствовал её взгляд на своём затылке.{/color}"
    
    ar "(тихо) Черт... Странная мадам... ладно."
    
    scene black with Dissolve(1.5)
    
    if not nat_drinks_with_us:
        jump park_drink_ambush_nataha   # Натаха перехватывает
    else:
        jump park_drink_with_nataha


# =============================================
# --- ПЬЕМ С НАТАХОЙ (РАСШИРЕННАЯ ВЕРСИЯ) ---
# =============================================
label park_drink_with_nataha:
    scene natapark with Dissolve(1.2)
    
    nar "{color=#000000}Натаха сидела на лавке с таким видом, будто она настоящая хозяйка района.{/color}"
    
    nataha "Давай, падай. Че стал там как не родной?"
    ar "Вот, держи."
    
    
    nar "{color=#000000}Я протянул ей одну из двушек. Она повертела ее в руках и одобрительно хмыкнула.{/color}"

    scene natabeer with Dissolve(1.0)
    
    nataha "(хмыкает) Нормально взял. Не нулевку и не грушевую мочу. Уважаю."
    ar "Я знаю толк в страданиях."
    
    nataha "(коротко смеётся, открывает банку) Ха. Ну, за знакомство, что ли..."

    # Переход на новый фон
    scene parkdrink with Dissolve(1.0)
    
    nar "{color=#000000}Мы чокнулись банками. Пиво было ледяным — именно таким, каким оно должно быть в такой день.{/color}"
    
    ar "(делает долгий глоток) Боже... Живой."
    
    nataha "(смотрит на него сбоку) Хорошо пошло... Слушай, Аркадий, ты какой-то не такой. Шмотки старые, а глаза... будто ты дед восьмидесятилетний в теле студента."
    
    ar "(с усмешкой) Если бы я тебе рассказал, ЧТО я видел, ты бы решила, что я перечитал дешёвой фантастики."

    nataha "Ну так расскажи."

    ar "Я не знаю что сказать. У меня такое ощущение, будто я сейчас нахожусь во сне и только это пиво способно меня разбудить. Словно вся моя жизнь всё, что у меня есть зависит только от этой бутылки."
    ar "Будто это едниственное что у меня сейчас есть..."
    ar "Наверное сейчас ты подумала, что я какой-то псих"

    scene parkdrink2 with Dissolve(1.0) 
    
    nataha "(серьезно) Да ладно тебе. Тут у каждого свои тараканы. Вон, ботан один за мной таскается, стихи читает... Безобидный, но бесит."
    
    ar "Ты про того, что за деревом прячется?"
    
    nataha "(не оборачиваясь) Ага. Забей. Он безвредный. Лучше скажи... ты реально веришь, что ты во сне? А если я тебя сейчас за руку укушу — проснёшься?"
    
    ar "В моём возрасте просыпаться — плохая примета. А пока... это самое реальное пиво в моей жизни."
      
    
    nar "{color=#000000}Сентябрьское солнце медленно клонилось к закату...{/color}"

    scene parkdrink3 with Dissolve(1.0)         
    
    nataha "(вдруг серьёзно) Слушай, а ты помнишь, какой сегодня день? Не по календарю, а вообще..."
    nataha "Почему мне иногда кажется, что я уже слышала этот шум ветра сто раз подряд?"
    
    ar "(сделав глоток) Так 3 сентября сегодня. Я проверял."    
    
    nataha "(тихо, почти про себя) Ну да… 3 сентября…"    
    
    nataha "Здесь всегда 3 сентября, Аркаш. Ты не замечал?"   
   
    ar "(про себя) Господи..."

    nataha "В любом случе, зачем вообще мозги забивать всяким хламом. Ты посмотри какой вечер то хороший"

    ar "Вечер действительно хороший. У меня, наверно никогда такого не было..."

    scene black with Dissolve(1.5)
    pause 0.8
    
    show text "{size=40}{color=#ffffff}{i}У меня никогда такого не было.{/i}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 0.5
    
    scene park with Dissolve(1.2)   
    show nataha_idle at truecenter with Dissolve(0.5) 
    
    nataha "(спрыгивает со скамейки и поправляет олимпийку) Ладно, Аркаша. Пойду я. Дел по горло, пацаны заждались."
    
    
    ar "Погоди. Ты сказала, что здесь всегда 3 сентября. Но ты же помнишь вчерашний день?"
    
    hide nataha_idle
    show nataha_ok at truecenter with Dissolve(0.4)
    
    nataha "(хмурится) Ну да. Вчера я на тренировку ходила, потом с пацанами на районе терли."
    
    ar "А вчера было 2 сентября?"
    
    hide nataha_ok
    show nataha_think at truecenter with Dissolve(0.4)
    
    nataha "(чешет затылок) Да нет… Вчера тоже было третье. И позавчера. Число не меняется."
    
    hide nataha_think
    show nataha_idle at truecenter with Dissolve(0.4)
    
    ar "(про себя) У них память работает, но сознание просто игнорирует аномалию..."
    
    nataha "Короче, Аркаш. Ты тут новенький. Привыкай — у нас тут свой ритм. Будет скучно — заходи утром на стадион, проверю твою «дыхалку»."
    
    hide nataha_idle with Dissolve(0.8)
    
    nar "{color=#000000}Натаха уходит вглубь аллеи. За ней, стараясь оставаться незамеченным, следует тень ботана в серой куртке.{/color}"
    
    $ alcohol += 1
    $ nat_relation += 2    

    $ sotka = False
    $ day1_last_success = "nat"
    jump day1_apartment_reflection

# =============================================
# НАТАХА ПЕРЕХВАТЫВАЕТ ПОСЛЕ МАГАЗИНА
# =============================================
label park_drink_ambush_nataha:
    scene park with Dissolve(1.2)

    nar "Я шел через парк как можно быстрее, уже предвкушал как улягусь на диван и выпью залпом сразу же пол бутылку холодненького пенного..."
    nar "Натаха вышла из-за дерева так резко, что я чуть не уронил пакет."


    show nataha_idle at truecenter with Dissolve(0.5)
    
    nataha "Опа, а вот и наш снабженец!"

    hide nataha_idle
    show nataha_grab at truecenter with flash
    show nataha_grab:
        yoffset 0
        linear 0.18 yoffset 55
        linear 0.10 yoffset 25
        linear 0.08 yoffset 45
    pause 0.6
    hide nataha_grab
    show nataha_idle at truecenter with flash
    
    nar "{color=#000000}Она ловко выдернула одну бутылку из пакета.{/color}"
    
    nataha "О, холодненькое. Одобряю. Спасибо за подгон, Аркаша!"
    nataha "Ну чё застыл? Давай за знакомство."    
    menu:
        "«Эй, это моё! Отдай назад»":
            ar "Эй, это моё!"
            nataha "Да не парься, ща вместе разопьём. Не жмись."
            nar "Она зачем-то вернула мне бутылку назад, отошла и уселась на скамью"
            nataha "Давай, присаживайся, в ногах правды нет."
            ar "...Ладно, похрен."
            
        "«Ладно... Давай за знакомство»":
            ar "Ладно... Давай за знакомство."
            nar "Она зачем-то вернула мне бутылку назад, отошла и уселась на скамью"
            nataha "Давай, присаживайся, в ногах правды нет."
            
    
    $ nat_drinks_with_us = True
    jump park_drink_with_nataha   # ← Переходит в расширенную сцену




# --- ВОЗВРАТ ПОСЛЕ ОГРАБЛЕНИЯ ---
label park_return_after_robbery:
    scene dvorka with Dissolve(1.5)
    ar "Гребаная гопница... И что теперь делать?"
    jump chapter1_menu

# =============================================================================
# ГАРАЖИ
# =============================================================================
label path_garages:
    ar "Ладно... если верить моей дырявой памяти, где-то здесь батя хранил свой «клад». Пара бутылок холодного, запрятанных так глубоко, что даже мать не нашла. Но есть проблема..."
    ar "Ключей нет. И я в упор не помню номер бокса. Помню только, что напротив него — местный Диснейленд для бедных. Гараж дяди Вити, который всё вокруг зарыл покрышками, чтобы мы в детстве ноги ломали..."
    scene black with Dissolve(1.0)    
    show text "{size=40}{color=#ffffff}{i}Пока я шел, я заметил, что город выглядит иначе. Он не такой, каким я его помню. Он стал словно одновременно и чище, и беднее — меньше рекламы, меньше лоска, меньше суетливого блеска. Но от этой чистоты и бедности веяло чем-то, чего я давно не чувствовал...{/i}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 0.5
    scene garaj_vhod  with Dissolve(1.0)
    ar "Вот я и на месте... Нужно найти батин гараж. Может сторож знает где он?"
    call screen garaj_interact

label storoj_talk:
    scene storoj  with Dissolve(0.8)
    stor "Слышь, пацан. Тебе чего тут? Бродячих собак кормить или медь тырить?"
    ar "Здрасьте... Эт самое… Я Аркадий, сын... ну, хозяина гаража. Мне бы ключи от будки взять, батя просил инструмент забрать."
    stor "(щурится) Аркадий? Не помню таких. Ключи я абы кому не даю. Иди отсюда, не мешай сканворд гадать."
    jump storoj_menu

label storoj_menu:
    menu:
        "Слушай дед, я бате скажу он тебя потом загнобит. Пусти по-хорошему!" if not refused_rude and not guard_options_reduced:
            stor "Слыш ты мелкий говнюк, я щас выйду и иши тебе надеру! Пошел отсюда нахрен, мелкий говнюк!"
            $ refused_rude = True
            jump storoj_menu

        "Может мы как-нибудь договоримся? (достать кошелек)" if not refused_bribe and not guard_options_reduced:
            stor "(резко) Ты мне тут взятки не суй! Ишь, выискался, бизнесмен. У меня тут порядок."
            $ refused_bribe = True
            jump storoj_menu

        "Слушай, отец, я внутри пузырь найду — тебе принесу. За понимание. (Предложить сделку)":
            stor "(замирает, в глазах появляется интерес) Пузырь, говоришь? Ну... батя твой, может, и заначил чего. Ладно. Ищи свой гараж. Как найдешь — скажи номер, я выдам связку. Но если обманешь — я тебя здесь же и закрою."
            $ sdelka_storoj = True
            $ guard_options_reduced = True
            jump garage_entrance

        "Да ну тебя, дед. Сам разберусь":
            $ guard_options_reduced = True
            jump garage_entrance

label garage_entrance:
    scene garaj_vhod  with Dissolve(0.8)
    call screen garaj_entrance_screen

label storoj_return:
    scene storoj  with Dissolve(0.8)
    
    if sdelka_storoj:
        stor "Ну что нашел свой гараж?"
        ar "Я еще вернусь"
        jump garage_entrance
    else:
        stor "Ну, чего еще?"
        jump storoj_menu

label enter_coop:
    scene garaj_vhod  with Dissolve(1.0)
    
    if sdelka_storoj:
        ar "Ладно, найдем мой гараж"
    else:
        ar "Придется действовать по старинке. Лом или кирпичи — лучшие ключи"
    
    scene gar1  with fade
    ar "Зашибись. И где мне теперь его искать?"

    call screen dalshe_screen
    scene gar2 
    call screen dalshe_screen
    scene gar3 
    call screen dalshe_screen
    scene gar4 
    call screen dalshe_screen

    scene gar1 

    ar "Я что, заблудился?.."

    nar "{color=#000000}Из-за угла гаража плавно вышла девушка, по виду напоминающая какую-то альтушку, только если бы альтушки были в нулевых.{/color}"

    show L normal at truecenter with Dissolve(0.5)

    nar "{color=#000000}Она подошла, сделала глоток из банки энергетика и смерила меня оценивающим взглядом.{/color}"

    show L drink at truecenter
    pause 0.2

    show L drink2 at truecenter
    pause 0.3

    show L drop at truecenter
    pause 0.15

    show L drop2 at truecenter
    pause 0.12

    show L drop3 at truecenter
    pause 0.18

    show L normal at truecenter with Dissolve(0.2)

    if robbed_by_nat:
        alt "Эй ты, побитый. Ты кто? Вид у тебя тот ещё..."
    else:
        alt "Ты кто?"

    menu:
        "«Я? Это ты кто?»":
            alt "(усмехается) А с чего это ты спрашиваешь, кто я такая, у меня дома?"
            ar "Дома?"
            alt "Ну да. Я здесь как дома. Всё знаю. Каждый кирпич, каждую крысу."
            ar "Даже знаешь, где мой гараж?"
            alt "Ну, если скажешь, кто ты, то, может, и знаю..."
            ar "Я Аркадий"          
            jump altushka_intro_merge   

        "Я Аркадий":
            jump altushka_intro_merge
            
        "(Молча смотреть на неё)":
            alt "Ну и чего уставился? Фоткать будешь или как?"
            ar "Эм... что?"
            alt "Ну вот я стою, вся такая красивая! Давай, доставай свою мыльницу, фоткай звезду!"
            ar "Да не хочу я... Да у меня и телефон без камеры... наверное."
            ar "(про себя) Чёрт, я реально не помню, что у меня в кармане — кнопочный кирпич или пустота."
            alt "Ой, ну ты и зануда. Скучный ты, дядя."
            jump altushka_dialogue_continue

label altushka_intro_merge:
    alt "(коротко смеётся) Аркадий? Ну и имечко..."
    ar "А что не нравится? Отличное имя. Звонкое."
    
    show L laugh at truecenter with Dissolve(0.15)
    
    show L laugh at truecenter:
        ease 0.07 xoffset -4
        ease 0.07 xoffset 4
        ease 0.07 xoffset -3
        ease 0.07 xoffset 3
        ease 0.07 xoffset 0
        repeat 3
    
    alt "Волнистое оно какое-то. Кучерявое. Прямо так и хочется добавить «Укупник»."
    
    show L smile at truecenter with Dissolve(0.25)

    alt "(всё ещё посмеиваясь) Ха-ха... ну ты не обижайся."

    jump altushka_dialogue_continue

label altushka_dialogue_continue:
    ar "Ладно, шутки в сторону. Мне вообще-то гараж найти нужно. Батя просил забрать... кое-что важное."
    alt "Так я могу помочь! Что в гараже лежит? Какая машина? Я всё-всё знаю про каждый бокс."
    
    menu:
        "Рассказать про гараж":
            alt "О, ты говоришь о том самом гараже, который сейчас у меня за спиной."
            jump garage_found
            
        "Сам найду":
            alt "Ну давай, дерзай."
            jump garage_search_start

# ==================== НОВЫЙ ПОИСК ГАРАЖА ====================
label garage_search_start:
    $ garage_search_count = 0
    $ current_search_garage = "gar2"
    jump garage_search_loop

label garage_search_loop:
    scene expression current_search_garage
    call screen garage_search_screen

label check_garage:
    if current_search_garage == "gar1":
        ar "Нашел! Это тот самый."
        jump garage_found
    else:
        $ fail_phrase = renpy.random.choice(["Пусто...", "Не тот замок", "Тут только старый хлам", "Кажется, не здесь"])
        ar "[fail_phrase]"
        jump garage_search_loop

label next_garage:
    $ garage_search_count += 1
    
    if garage_search_count == 5:
        $ current_search_garage = "gar1"
    else:
        $ current_search_garage = renpy.random.choice(fake_garages)
        if garage_search_count > 5:
            $ garage_search_count = 1
            
    jump garage_search_loop

# ==================== ГАРАЖ НАЙДЕН ====================
label garage_found:
    scene gar1  with fade
    
    if sdelka_storoj:
        menu:
            "Взломать гараж":
                jump break_garage
            "Сходить за ключами":
                jump get_keys_from_guard
    else:
        menu:
            "Взломать гараж":
                jump break_garage

label get_keys_from_guard:
    scene storoj  with Dissolve(0.8)
    stor "На, держи свои ключи, только не потеряй."
    ar "Спасибо."
    jump garage_unlock

label garage_unlock:
    scene gar1 
    call screen garage_unlock_screen

label open_garage:
    scene gar_open  with Dissolve(0.6)
    call screen enter_garage_screen

label break_garage:
    scene black with Dissolve(0.8)
    show text "{size=40}{color=#ffffff}Я некоторое время возился с петлями, вдруг альтушка подошла сзади с монтировкой и произнесла: «Сдвинься, хакер, сейчас магия будет». Скрежет металла — и путь свободен{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    jump enter_garage

label enter_garage:
    scene ingar  with Dissolve(0.8)
    nar "Внутри темно, пахнет старой резиной, пылью и «отработкой». Свет падает полосой через открытую дверь. Альтушка без приглашения заходит внутрь, с любопытством разглядывая барахло."
    scene ingar2  with Dissolve(0.8)
    jump inside_garage_dialogue

# ==================== ДИАЛОГ ВНУТРИ ГАРАЖА ====================
label inside_garage_dialogue:
    menu:
        "Слышь, а тебя кто приглашал? Вали отсюда, я тут сам разберусь":
            alt "(лицо резко меняется, она фыркает) Ой, да сдались мне твои ржавые гайки. Сиди тут сам, зануда."
            $ lun_relation -= 1
            scene ingar_couch1 with Dissolve(0.6)
            ar "Ну и назойливая. Пусть валит."
            
            scene black with Dissolve(0.8)
            show text "{size=36}{color=#ffffff}Я начал методично перерывать полки. То и дело находил разные предметы, которые вызывали у меня странновато-горькое чувство ностальгии. Наконец, за старым ящиком с инструментами, находится заветный трофей — запотевшая бутылка 0.5 с простой этикеткой.{/color}{/size}" at truecenter with dissolve
            pause
            hide text with dissolve
            
            ar "Отлично. Наконец-то можно культурно посидеть. Надеюсь у сторожа будут рюмки."
            
            if sdelka_storoj:
                jump return_to_guard_fail
            else:
                jump refuse_lun_no_deal_fail

        "Слушай... раз уж ты здесь, помоги найти кое-что. Батя тут бутылку водки прятал.":
            scene black with Dissolve(0.8)
            show text "{size=36}{color=#ffffff}Мы начали методично перерывать полки. Я то и дело находил разные предметы, которые вызывали у меня странновато-горькое чувство ностальгии. Наконец, за старым ящиком с инструментами, находится заветный трофей — запотевшая бутылка 0.5 с простой этикеткой.{/color}{/size}" at truecenter with dissolve
            pause
            hide text with dissolve
            
            scene ingar_couch1  with Dissolve(0.6)
            show L normal at truecenter
            alt "(глаза загораются) О-о-о, добыча! Слушай, Аркаша... плесни мне немного в энергетик? Чтобы, ну... вкуснее было."
            ar "(с подозрением) А тебе вообще сколько лет, мелочь? Мама не заругает?"
            alt "(загадочно улыбается, помешивая пальцем в банке) Мне восемнадцать. Мне... всегда восемнадцать…"

            if sdelka_storoj:
                menu:
                    "Нет. Я обещал сторожу, распьем с ним":
                        alt "(закатывает глаза) А зачем ему всё отдавать? Дед старый, ему вредно. Плесни мне, остальное сам допей. Будь проще!"
                        menu:
                            "Ладно, давай сюда свою банку":
                                jump pour_to_luni
                            "Нет, я поступлю по совести. А ты иди гуляй. Маленькая еще.":
                                alt "Ну и зануда. Скучно с тобой."
                                $ lun_relation -= 1
                                jump return_to_guard_fail
                    "Ладно, давай сюда свою банку":
                        jump pour_to_luni
            else:
                menu:
                    "Ладно, давай сюда свою банку":
                        jump pour_to_luni
                    "Нет, я поступлю по совести. А ты иди гуляй. Маленькая еще.":
                        alt "Ну и зануда. Скучно с тобой."
                        $ lun_relation -= 1
                        jump refuse_lun_no_deal_fail

label pour_to_luni:
    scene gardrink with Dissolve(1.0)
    
    alt "(помешивает пальцем, делает глоток, щурится) Во. Теперь жить можно. А то энергетик один — как песок грызть. А так… романтика."
    
    ar "(кряхтит) Да... романтика... пить водку с энергетиком в гараже, среди отработанного масла и крысиного помета."
    
    alt "(смеется) Ой, не прибедняйся. Тут уютно. Гаражи — они как большие железные звери. Лежат, дышат, ничего не хотят от тебя. Лучше, чем люди."
    
    ar "С людьми... да... Сложно."    

    scene ingarcouchlun with Dissolve(0.8)

    alt "Знаешь... здесь в гаражах время как будто замерло. Все эти мужики, деды... они годами делают одно и то же. Крутят одни и те же гайки. Тебе не кажется, что мы все тут... немного застряли?"
    
    ar "(горько усмехается) Ты даже не представляешь, насколько ты права."    

    scene ingarcouchlun2 with Dissolve(0.6)    

    alt "Слушай, Аркаша… а мы ведь даже не знакомы. Ты всегда в гаражи врываешься, водку найденышам наливаешь?"

    ar "Так ты представься, мы и познакомимся."
    
    alt "(делает пафосное лицо, выпрямляется) Ладно, так и быть. Меня зовут Лунь."
    
    pause 0.8
    
    alt "(она вдруг смущается на секунду) Да, просто Лунь. Для друзей."
    
    ar "Лунь? Это вообще имя?"
    
    scene ingarcouchlun with Dissolve(0.4)
    
    alt "(фыркает) А Аркадий — это порода собак? Или дедушка из анекдота?"
    
    ar "Тоже верно..."
    ar "Но серьезно... это не совсем обычное имя. Это кто тебя так назвал?"
    
    scene ingarcouchlun2 with Dissolve(0.5)
    
    alt "Кто кто... я сама. Кто ж еще..."
    
    scene black with Dissolve(1.2)
    pause 1.0
    
    scene gardrink2 with Dissolve(1.5)
    
    nar "Мы просидели так до самого заката. Водка стояла между нами — дешевая, горькая, совсем как время, в которое меня выбросило. Она рассказывала про группы, про которые я забыл, зачитывала отрывки их песен наизусть."
    
    scene gardrink3 with Dissolve(2.0)
    
    nar "Она не спрашивала, откуда я. Только один раз провела пальцем по моей ладони — холодным, с обкусанным ногтем, покрытым чёрным лаком, и сказала: «У тебя старые глаза. Словно тебе не 20, а 40» и в этот момент мне стало невероятно тоскливо."
    
    scene gardrink4 with Dissolve(2.0)
    
    nar "В гараже пахло бензином, энергетиком и её ментоловыми сигаретами. Она достала CD-плеер, дала мне один наушник и положила голову мне на плечо. Весь мир снаружи куда-то исчез, она сидела и улыбалась уголками рта. Мы просто сидели молча и слушали её музыку."
    
    scene gardrink5 with Dissolve(2.0)
    
    nar "Вернее она слушала свою музыку. А я просто сидел и думал о том, что у меня никогда в жизни не было таких дней. Я так много упустил."
    
    scene black with Dissolve(1.5)
    pause 0.8
    
    show text "{size=40}{color=#ffffff}{i}Я так много упустил.{/i}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 0.5
    
    scene ingar_couch1 with Dissolve(1.0)
    show L normal at truecenter
    
    lun "(игриво, но уже устало) Ну ладно, Аркаша… Хорошо посидели. Ты, конечно, странный, как будто из космоса свалился, но с тобой весело."
    
    ar "Ты иди давай. Темно уже. Мать, небось, с ума сойдет."
    
    show L wave at truecenter
    
    lun "(машет рукой на прощание — широко, по-детски) Да ладно, привыкла уже."
    lun "Не теряй. И запомни: я знаю здесь всё."
    
    ar "Ладно. Пока, Лунь."
    
    lun "(уже уходя, не оборачиваясь, вскидывает руку) Во имя Луны, Аркадий! Не пропадай!"
    
    hide L wave with Dissolve(0.6)
    
    nar "(Лунь уходит в сторону выхода, растворяясь в сумерках. Её шаги глохнут среди железа и пыли. Я остался один. Я посмотрел еще раз на то место, где только что была Лунь, потом на бутылку, потом на гараж.)"
    
    ar "(мысленно) Странная она конечно... но забавная. Ладно... пора домой."
    ar "Пора придумать и проснуться в правильном месте, в правильное время..."
    
    $ lun_relation += 2
    $ alcohol += 1

    scene black with Dissolve(1.2)
    show text "{size=50}{color=#ffffff}*звуки закрывания гаража*{/color}{/size}" at truecenter with dissolve
    pause 2.3
    hide text with dissolve

    scene garnight with Dissolve(1.0)

    show garnight2:
        alpha 0.0
        linear 0.12 alpha 1.0
        pause 0.18
        linear 0.12 alpha 0.0
        pause 0.2
        linear 0.12 alpha 1.0
        pause 0.55
        linear 0.12 alpha 1.0
        pause 0.05
        repeat

    nar "{color=#000000}Солнце скрылось за горизонтом. Гаражный кооператив тонет в густых синих тенях.{/color}"

    ar "Фух... Всё, сейчас проспаться, а завтра... завтра я обязан проснуться в своей квартире, а не в этом пыльном музее."

    nar "{color=#000000}Я прошёл кооператив и вышел через задний выход, чтобы не нарваться на обманутого сторожа. К счастью, он ещё не успел запереть его на ночь.{/color}"

    hide garnight2 with Dissolve(0.7)

    scene garexit with Dissolve(1.0)

    nar "{color=#000000}Вдруг, у бетонного забора, я заметил девушку.{/color}"

    show ang1 at truecenter with Dissolve(0.6)

    ar "(замедляет шаг) Э-эй... Девушка?"

    nar "{color=#000000}Она медленно повернула голову. На её лице — спокойная, едва заметная улыбка. Она не смотрит на меня не как на прохожего, она прямо в мою сорокалетнюю, прокуренную душу...{/color}"

    ar "Слушай, ты... Ты, наверное, к Лунь пришла? Она уже ушла…"

    nar "{color=#000000}Тишина. Только гул машин где-то вдалеке. Она молчит. Она просто продолжает улыбаться, и в этой улыбке нет ни капли тепла.{/color}"

    ar "(раздраженно) Ну, чего молчишь? Язык проглотила? Или ты тоже — часть «праздничного обновления» к третьему сентября?"

    nar "{color=#000000}Я сделал шаг к ней, протягивая руку, но остановился. От неё веет холодом, как от открытого холодильника в морге. Странное чувство — мне кажется, что если я коснусь её, то пальцы просто пройдут сквозь пиксели.{/color}"

    ar "(отступая) Ладно... Принято. Ты у нас «загадочный NPC». Понял. Больше не лезу."

    hide ang1 with Dissolve(0.5)

    nar "{color=#000000}Я обошел ее по широкой дуге и вышел из кооператива.{/color}"
    nar "{color=#000000}Даже когда я оказался у неё за спиной, то чувствовал её взгляд на своем затылке.{/color}"

    ar "(тихо) Черт... Да ну вас всех. Я спать."

    $ plan = False
    $ day1_last_success = "lun"
    jump day1_apartment_reflection

label return_to_guard_fail:
    scene storoj with Dissolve(0.8)
    stor "Неплохо. Хороший товар."
    ar "Ну же, давай давай, наливай."
    stor "Куда тебе наливать, мелкий?"
    stor "Я тебе помог и в благородство играть не буду, понял? Вали отсюда!"
    ar "Ты чего, дед, а как же..."
    stor "(криком) Вали отсюда пока я ментов не вызвал! Еще я с вылупком малолетним водку не пил!"

    scene black with Dissolve(1.5)
    show text "{size=70}{color=#ff4444}{b}ЭПИЧЕСКИЙ ПРОВАЛ{/b}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    
    scene dvorka with Dissolve(1.5)
    ar "Гребаный сторож. Ну и кидала. Ну ничего, печень ему еще отомстит. Надеюсь водка была паленой."
    
    $ plan = False
    jump chapter1_menu

label refuse_lun_no_deal_fail:
    scene black with Dissolve(1.5)
    show text "{size=40}{color=#ffffff}Я только было собирался расслабиться, как в гараж кто-то постучал. Это был полицейский. Кажется сторож заметил, как я взламывал гараж. Как я не пытался объяснить, что я сын владельца гаража, он, кажется, меня не слушал. Все что он делал - это смотрел на мою бутылку водки. Пришлось её отдать{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve

    scene black with Dissolve(1.0)
    show text "{size=70}{color=#ff4444}{b}ЭПИЧЕСКИЙ ПРОВАЛ{/b}{/color}{/size}" at truecenter with dissolve
    pause 3.0
    hide text with dissolve
    
    scene dvorka with Dissolve(1.5)
    ar "Гребаный сторож. Ну ничего, печень ему еще отомстит. Надеюсь водка была паленой."
    
    $ plan = False
    jump chapter1_menu

label refuse_and_guard:
    jump return_to_guard_fail


# =============================================================================
# ПРОВАЛ ДНЯ: НИ ДЕНЕГ, НИ ПЛАНА
# =============================================================================
label day1_fail_start:
    scene dvorka with Dissolve(1.2)

    ar "Ну вот и всё... идеи кончились... мне нужно подумать."

    call screen think_button_screen

label day1_fail_think:
    scene sad1 with Dissolve(1.2)

    nar "{color=#000000}Я бродил по двору и пытался осознать, что сегодня произошло.{/color}"
    nar "{color=#000000}Я всё ещё не могу понять, где я и что происходит.{/color}"
    nar "{color=#000000}И эта трезвость... она выводит меня из себя.{/color}"

    scene sad2 with Dissolve(1.0)

    nar "{color=#000000}Итог дня. Деньги — минус. Ясность ума — минус. Достоинство — оно у меня вообще было?{/color}"
    nar "{color=#000000}Сорок лет опыта. Тысячи часов в играх. И я не смог раздобыть бутылку пива в городе, где её продают даже табуреткам.{/color}"

    scene sad3 with Dissolve(1.0)

    nar "{color=#000000}В голове крутился один и тот же вопрос: как?{/color}"

    scene sad4 with Dissolve(2.5)

    nar "{color=#000000}Как я умудрился слить ОБА захода?{/color}"
    nar "{color=#000000}Это уже не невезение. Это спидран по провалам. Мировой рекорд. Без багов и глитчей, чистое прохождение — руками.{/color}"

    scene sad5 with Dissolve(1.0)

    nar "{color=#000000}Я поднял глаза на окна. За ними горел свет. Там люди. У людей — ужин. У некоторых, страшно представить, — холодное пиво.{/color}"
    nar "{color=#000000}А у меня — двор, фонарь и звенящая, кристальная, отвратительная трезвость.{/color}"

    scene sad6 with Dissolve(1.0)

    nar "{color=#000000}Трезвость — это вообще что за режим такой?{/color}"
    nar "{color=#000000}Мир слишком резкий. Звуки слишком громкие. Мысли... мысли вообще не затыкаются. Кто-то выкрутил мне все настройки графики на ультра, а отключить нельзя.{/color}"
    nar "{color=#000000}Теперь понятно, почему я двадцать лет играл на минималках.{/color}"

    scene sad7 with Dissolve(1.0)

    nar "{color=#000000}Может, в этом и смысл? Может, эта симуляция специально держит меня трезвым?{/color}"
    nar "{color=#000000}Чтобы я, так сказать, «посмотрел на свою жизнь ясным взглядом»?{/color}"

    scene sad8 with Dissolve(1.0)

    nar "{color=#000000}Спасибо, посмотрел. Верните как было.{/color}"

    scene black with Dissolve(1.5)
    pause 0.8

    scene dvorka with Dissolve(1.2)

    nar "{color=#000000}Я сделал ещё один круг по двору. Лавочка. Турник. Ковёр на трубе для выбивания — висит так, будто висел тут до моего рождения и будет висеть после тепловой смерти вселенной.{/color}"
    nar "{color=#000000}Стабильность. Хоть у кого-то в этом мире она есть.{/color}"
    nar "{color=#000000}Ноги гудели. Голова гудела. Даже душа — и та гудела, хотя я был уверен, что пропил её ещё в две тысячи пятнадцатом.{/color}"

    ar "Ладно."
    ar "Признаём поражение. Сегодняшний день откатать не вышло. Сейв запорот."
    ar "Остаётся одно — домой. Лечь. Закрыть глаза."
    ar "И молиться всем богам, серверам и админам этой симуляции, чтобы завтра я проснулся в своей квартире. В своём теле. Со своим пузом, одышкой и ящиком фильтрованного у кровати."
    ar "Там я хотя бы знал правила."

    nar "{color=#000000}Я развернулся и подошёл к своему подъезду. У входа стояла девушка.{/color}"

    show ang1 at truecenter with Dissolve(0.6)

    ar "(замедляет шаг) Э-эй... Девушка?"

    nar "{color=#000000}Она медленно повернула голову. На её лице — спокойная, едва заметная улыбка. Она не смотрит на меня не как на прохожего — она смотрит прямо в мою сорокалетнюю, прокуренную душу...{/color}"

    ar "Слушай, ты... Мы... Я тебя где-то видел?"

    nar "{color=#000000}Тишина. Только гул машин и шум ветра. Она молчит. Она просто продолжает улыбаться, и в этой улыбке нет ни капли тепла.{/color}"

    ar "Ну, чего молчишь? Язык проглотила? Или ты тоже — часть «праздничного обновления» к третьему сентября?"

    nar "{color=#000000}Я сделал шаг к ней, протягивая руку, но остановился. От неё веет холодом, как от открытого холодильника в морге. Странное чувство — мне кажется, что если я коснусь её, то пальцы просто пройдут сквозь пиксели.{/color}"

    ar "(отступая) Ладно... Принято. Ты у нас «загадочный NPC». Понял. Больше не лезу."

    hide ang1 with Dissolve(0.5)

    nar "{color=#000000}Я обошёл её по широкой дуге и зашёл в подъезд.{/color}"
    nar "{color=#000000}Даже когда я оказался у неё за спиной, то чувствовал её взгляд на своём затылке.{/color}"

    ar "(тихо) Да ну вас всех к чертовой матери, я спать."

    jump day1_fall_asleep

# =============================================================================
# КВАРТИРА В КОНЦЕ ДНЯ 1 -> СОН -> ПЕРЕХОД НА ДЕНЬ 2
# Сюда попадают все три "успешные" концовки (Наташа/Лунь/Света) сразу после
# своей уникальной уличной сцены. У провальной концовки (day1_fail_think)
# уже есть собственная развернутая рефлексия (sad1-sad8), поэтому она эту
# сцену пропускает и уходит сразу в day1_fall_asleep.
# =============================================================================
label day1_apartment_reflection:
    scene black with Dissolve(1.5)
    nar "{color=#000000}Дорога до дома слилась в один смазанный от выпитого кадр. Помню только, что несколько раз чуть не влетел в бордюр — видимо, ещё не отвык от него после вчерашнего.{/color}"

    scene room08ev with Dissolve(1.5)
    nar "{color=#000000}Знакомая до тошноты комната две тысячи восьмого. Даже в этой петле она встречает меня одинаково — тесно, чуждо и почему-то уже почти по-родному.{/color}"

    if day1_last_success == "nat":
        ar "(стягивает кроссовки, падает на кровать) Гопница. Серьезно. Из всех людей в этом городе меня выслушала гопница с турника."
        ar "И знаешь что? Это было... нормально. Без понтов, без доната, без «милый, поддержи копеечкой». Просто два человека и банка теплого пива."
        ar "(усмехается в потолок) Сорок лет опыта общения с людьми — и только сегодня, в чужом двадцатилетнем теле, я наконец поговорил с кем-то по-человечески."
        if lun_relation <= -1:
            ar "(вздыхает) Хотя вот с той, из гаражей, вышло не очень. Надо будет как-то загладить. Если, конечно, у этого дня вообще есть завтра."
        elif sveta_relation <= -1:
            ar "(поморщился) Ту студентку у ларька я, конечно, обидел знатно. Ну да ладно, первокурсницы отходчивые. Наверное."

    elif day1_last_success == "lun":
        nar "{color=#000000}Я сел на край кровати и стал разглядывать свои ладони.{/color}"
        ar "Лунь. Что за имя вообще такое. И что за человек вообще такой."
        ar "«Если я остановлюсь — я исчезну». Бред же. Красивый, но бред. Хотя я вот тоже не особо понимаю, что со мной станет, если я перестану дёргаться."
        ar "(потирает лицо) Стихи свои так и не показала. Ну и ладно. Будет повод дожить до дня, когда покажет."
        if nat_relation <= -1:
            ar "(морщится) Ту гопницу из парка надо бы найти и стрясти свою сотку... но не сегодня. Сегодня я слишком пьян для мести."
        elif sveta_relation <= -1:
            ar "А вот со студенткой у ларька я, кажется, повёл себя как последний мудак. Значит, будет что исправлять."

    elif day1_last_success == "sveta":
        ar "(падает на кровать, глядя в потолок) Света. Двадцать лет, «Отвертка» и мечты о большой сцене. Раньше я бы такую на стриме поднял на смех."
        ar "А сегодня просто шёл рядом и кивал. И знаешь, было приятно. Хоть кто-то за весь день ничего от меня не хотел, кроме компании."
        ar "(усмехается) Хотя, наверное, зря я её не отговорил от пересдачи. Ну да ладно, не мамка ей."
        if lun_relation <= -1:
            ar "(хмурится) Хотя вот с той энергичной из гаражей я обошёлся не очень. Ладно, разберусь, если будет с чем разбираться."
        elif nat_relation <= -1:
            ar "(морщится) И та гопница на меня зуб теперь имеет. Вечер получился приятным только наполовину, получается."

    else:
        ar "(тяжело садится на кровать) Ну и денёк. Дичайший, если совсем честно."

    if alcohol > 0:
        ar "(зевает, ворочается) В голове приятно шумит. Хоть что-то в этом дурдоме работает как надо — алкоголь. Уважаю стабильность."

    jump day1_fall_asleep


label day1_fall_asleep:
    scene room08ev with Dissolve(1.0)
    show room08ev at truecenter with Dissolve(0.8)
    nar "{color=#000000}Я стянул с себя всё, что можно было стянуть не вставая, и рухнул на кровать. Потолок надо мной привычно потрескался ровно в тех же местах, что и вчера. Что бы это «вчера» ни значило.{/color}"
    ar "(шепотом, в темноту) Ладно, симуляция. Если ты меня слышишь — дай, пожалуйста, нормальное утро. Хоть раз."
    nar "{color=#000000}Ответа, разумеется, не последовало. Только гул холодильника и где-то вдалеке лай собаки — всегда одной и той же, в одно и то же время.{/color}"
    nar "{color=#000000}Веки налились свинцом. Мысли расползались, теряя форму, как всегда бывает на грани сна.{/color}"

    scene black with Dissolve(3.0)
    pause 1.5

    show text "{size=60}{color=#ffffff}{b}КОНЕЦ ПЕРВОГО ДНЯ{/b}{/color}{/size}" at truecenter with dissolve
    pause
    hide text with dissolve
    pause 1.0

    jump day2_router
