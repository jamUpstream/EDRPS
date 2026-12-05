from pathlib import Path
from struct import pack
from zlib import compress, crc32


ROOT = Path(__file__).resolve().parents[1] / 'src' / 'art'
ROOT.mkdir(parents=True, exist_ok=True)


def png(name, width, height, pixels):
    def chunk(kind, data):
        return pack('>I', len(data)) + kind + data + pack('>I', crc32(kind + data))

    rows = b''.join(b'\0' + bytes(c for px in row for c in px) for row in pixels)
    destination = ROOT / (name + '.png')
    destination.write_bytes(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', pack('>IIBBBBB', width, height, 8, 6, 0, 0, 0))
                            + chunk(b'IDAT', compress(rows, 9)) + chunk(b'IEND', b''))


def transparent_grid(width, height):
    return [[(0, 0, 0, 0)] * width for _ in range(height)]


GLYPHS = {
    'A': ('.###.', '##.##', '##.##', '#####', '##.##', '##.##', '##.##'),
    'B': ('####.', '##.##', '##.##', '####.', '##.##', '##.##', '####.'),
    'E': ('#####', '##...', '##...', '####.', '##...', '##...', '#####'),
    'F': ('#####', '##...', '##...', '####.', '##...', '##...', '##...'),
    'G': ('.####', '##...', '##...', '##.##', '##.##', '##.##', '.####'),
    'H': ('##.##', '##.##', '##.##', '#####', '##.##', '##.##', '##.##'),
    'P': ('####.', '##.##', '##.##', '####.', '##...', '##...', '##...'),
    'I': ('#####', '..##.', '..##.', '..##.', '..##.', '..##.', '#####'),
    'K': ('##.##', '##.##', '####.', '###..', '####.', '##.##', '##.##'),
    'C': ('.####', '##...', '##...', '##...', '##...', '##...', '.####'),
    'D': ('####.', '##.##', '##.##', '##.##', '##.##', '##.##', '####.'),
    'U': ('##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'),
    'L': ('##...', '##...', '##...', '##...', '##...', '##...', '#####'),
    'M': ('##.##', '#####', '#####', '##.##', '##.##', '##.##', '##.##'),
    'O': ('.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'),
    'N': ('##.##', '###.#', '###.#', '##.##', '#.###', '#.###', '##.##'),
    'R': ('####.', '##.##', '##.##', '####.', '###..', '##.##', '##.##'),
    'S': ('.####', '##...', '##...', '.###.', '...##', '...##', '####.'),
    'T': ('#####', '..##.', '..##.', '..##.', '..##.', '..##.', '..##.'),
    'V': ('##.##', '##.##', '##.##', '##.##', '##.##', '.###.', '..#..'),
    'W': ('##.##', '##.##', '##.##', '#####', '#####', '##.##', '#...#'),
    'Y': ('##.##', '##.##', '.###.', '..##.', '..##.', '..##.', '..##.'),
    'Z': ('#####', '...##', '..##.', '.##..', '##...', '##...', '#####'),
    '0': ('.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'),
    '1': ('..##.', '.###.', '..##.', '..##.', '..##.', '..##.', '#####'),
    '2': ('.###.', '##.##', '...##', '..##.', '.##..', '##...', '#####'),
    '3': ('####.', '...##', '...##', '.###.', '...##', '...##', '####.'),
    '4': ('##.##', '##.##', '##.##', '#####', '...##', '...##', '...##'),
    '5': ('#####', '##...', '##...', '####.', '...##', '...##', '####.'),
    '6': ('.####', '##...', '##...', '####.', '##.##', '##.##', '.###.'),
    '7': ('#####', '...##', '...##', '..##.', '..##.', '.##..', '.##..'),
    '8': ('.###.', '##.##', '##.##', '.###.', '##.##', '##.##', '.###.'),
    '9': ('.###.', '##.##', '##.##', '.####', '...##', '...##', '####.'),
    '×': ('.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '.....'),
}

def lettering(name, title, light, middle, rim, shadow, trailing=1):
    width = sum(6 if letter != ' ' else 3 for letter in title) + trailing
    art = transparent_grid(width, 9)
    pixels = []
    x = 0
    for letter in title:
        if letter == ' ':
            x += 3
            continue
        for y, row in enumerate(GLYPHS[letter]):
            pixels.extend((x + dx, y) for dx, value in enumerate(row) if value == '#')
        x += 6

    for x, y in pixels:
        art[y + 2][x + 1] = (*shadow, 255)
        art[y + 1][x + 1] = (*rim, 255)
    for x, y in pixels:
        art[y][x] = (*(light if y < 4 else middle), 255)
    png(name, width, 9, art)


NEUTRAL = ((236, 241, 232), (177, 201, 215), (57, 91, 130), (31, 34, 58))
PLAYER = ((237, 248, 246), (130, 213, 254), (43, 100, 181), (21, 34, 64))
CPU = ((255, 239, 188), (255, 178, 106), (176, 76, 57), (76, 35, 47))

lettering('epic-duel-title', 'EPIC DUEL', *NEUTRAL)
lettering('result-player', 'ROUND WON', *PLAYER)
lettering('result-cpu', 'CPU WINS', *CPU)
lettering('result-draw', 'DRAW', *NEUTRAL)
lettering('duel-player', 'YOU WIN THE DUEL', *PLAYER)
lettering('duel-cpu', 'CPU WINS THE DUEL', *CPU)
lettering('speed-double', '2×', *CPU)
lettering('setup-title', 'MATCH SETUP', *NEUTRAL)
lettering('start-duel', 'START DUEL', *PLAYER)
lettering('play-again', 'PLAY AGAIN', *PLAYER)
lettering('main-menu', 'MAIN MENU', *NEUTRAL)
lettering('leave-duel', 'LEAVE DUEL', *NEUTRAL)
lettering('keep-playing', 'KEEP PLAYING', *PLAYER)
lettering('menu', 'MENU', *NEUTRAL)
lettering('hand-shop', 'HAND SHOP', *NEUTRAL)
lettering('hud-you', 'YOU', *PLAYER)
lettering('hud-cpu', 'CPU', *CPU)
lettering('hud-round', 'ROUND', *NEUTRAL)
lettering('hud-best-of', 'BEST OF', *NEUTRAL)
lettering('hud-digits', '0123456789', *NEUTRAL, trailing=0)
lettering('sound-on', 'SOUND ON', *NEUTRAL)
lettering('sound-off', 'SOUND OFF', *CPU)
for label in ('Easy', 'Normal', 'Hard', 'Left', 'Right', '3', '5', '7'):
    lettering(f'option-{label.lower()}', label.upper(), *NEUTRAL)
for move, title in {'rock': 'GRAVITY CORE', 'paper': 'RAZOR CHOP', 'scissors': 'CROSS BLADES'}.items():
    lettering(f'move-{move}', move.upper(), *PLAYER)
    lettering(f'player-{move}', title, *PLAYER)
    lettering(f'cpu-{move}', title, *CPU)

ICONS = {
    'rock': ('.........', '...##....', '..#++##..', '.#++++##.', '##++++##.', '##++####.', '.######..', '..####...', '.........'),
    'paper': ('.........', '..####...', '..#++##..', '..#+++#..', '..#+++#..', '..#+++#..', '..#+++#..', '..#####..', '.........'),
    'scissors': ('.........', '..+....+.', '...+..+..', '....#+...', '....#....', '..##.##..', '.#..#..#.', '.#..#..#.', '..##.##..'),
}

for name, bitmap in ICONS.items():
    art = transparent_grid(9, 9)
    for y, row in enumerate(bitmap):
        for x, value in enumerate(row):
            if value == '#':
                art[y][x] = (103, 183, 238, 255)
            elif value == '+':
                art[y][x] = (184, 231, 246, 255)
    png(name, 9, 9, art)
