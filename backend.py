import json
import networkx as nx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
import os

app = FastAPI(title="ПолиНавигатор API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"]
)

# Словарь корпусов: ключ → путь к JSON
BUILDINGS = {
    "corp5": "data/corp5/corp5_api.json",
    "corp6": "data/corp6/corp6_api.json"
}

graphs = {}
data_store = {}

for building_key, file_path in BUILDINGS.items():
    if not os.path.exists(file_path):
        print(f"⚠️  {file_path} не найден — корпус {building_key} пока недоступен")
        continue

    with open(file_path, 'r', encoding='utf-8') as f:
        data = json.load(f)

    data_store[building_key] = data

    G = nx.Graph()
    for node in data['graph']['nodes']:
        G.add_node(
            node['id'],
            floor=node['floor'],
            type=node['type'],
            x=node['x'],
            y=node['y']
        )
    for edge in data['graph']['edges']:
        G.add_edge(edge['from'], edge['to'], weight=edge['weight'])

    graphs[building_key] = G
    print(f"✅ {building_key}: {G.number_of_nodes()} узлов, {G.number_of_edges()} рёбер, {len(data['rooms'])} аудиторий")


def build_route(building_key: str, room_number: str):
    if building_key not in graphs:
        return None, f"Корпус '{building_key}' недоступен"

    G = graphs[building_key]
    data = data_store[building_key]

    target_node_id = data['rooms'].get(room_number)
    if not target_node_id:
        return None, f"Аудитория '{room_number}' не найдена. Доступные: {list(data['rooms'].keys())[:10]}"

    if target_node_id not in G:
        return None, f"Узел '{target_node_id}' не найден в графе"

    start_node = data['start_node']
    if start_node not in G:
        return None, f"Точка старта '{start_node}' не найдена"

    # Фильтр: удаляем все аудитории, кроме целевой
    H = G.copy()
    rooms_to_remove = [n for n, d in H.nodes(data=True)
                       if d.get('type') == 'room' and n != target_node_id]
    H.remove_nodes_from(rooms_to_remove)

    if target_node_id not in H:
        return None, f"Аудитория '{room_number}' отрезана от коридора"

    neighbors = list(H.neighbors(target_node_id))
    if not neighbors:
        return None, f"У аудитории '{room_number}' нет выхода в коридор"

    best_path, best_dist = None, float('inf')
    for neighbor in neighbors:
        try:
            p = nx.shortest_path(H, source=start_node, target=neighbor, weight='weight')
            d = nx.shortest_path_length(H, source=start_node, target=neighbor, weight='weight')
            edge_w = H[neighbor][target_node_id]['weight']
            if d + edge_w < best_dist:
                best_dist = d + edge_w
                best_path = p + [target_node_id]
        except nx.NetworkXNoPath:
            continue

    if best_path is None:
        return None, "Маршрут не найден"

    route_coords = [{"id": nid, "x": G.nodes[nid]['x'], "y": G.nodes[nid]['y'],
                     "floor": G.nodes[nid]['floor'], "type": G.nodes[nid]['type']}
                    for nid in best_path]

    hints = [{"node_id": nid, "text": data['hints'][nid]}
             for nid in best_path if nid in data['hints']]

    floors_visited = list(dict.fromkeys(c['floor'] for c in route_coords))

    return {
        "building": data['building'],
        "room_number": room_number,
        "route": route_coords,
        "hints": hints,
        "floors_visited": floors_visited,
        "total_distance": round(best_dist, 2),
        "steps_count": len(best_path)
    }, None


# === API-эндпоинты ===

@app.get("/api/service")
async def root():
    return {
        "service": "ПолиНавигатор API",
        "buildings": list(BUILDINGS.keys()),
        "available_buildings": [k for k in graphs.keys()]
    }


@app.get("/api/{building}/rooms")
async def get_rooms(building: str):
    if building not in data_store:
        raise HTTPException(status_code=404, detail=f"Корпус '{building}' не найден")
    return {
        "building": data_store[building]['building'],
        "rooms": list(data_store[building]['rooms'].keys()),
        "count": len(data_store[building]['rooms'])
    }


@app.get("/api/{building}/route/{room_number}")
async def get_route(building: str, room_number: str):
    result, error = build_route(building, room_number)
    if error:
        raise HTTPException(status_code=404, detail=error)
    return result


@app.get("/api/{building}/map")
async def get_map_info(building: str):
    if building not in data_store:
        raise HTTPException(status_code=404, detail=f"Корпус '{building}' не найден")
    data = data_store[building]
    # размеры берём из первого узла (в map_editor.py они сохраняются в image_size)
    with open(BUILDINGS[building], 'r', encoding='utf-8') as f:
        raw = json.load(f)
    img = raw.get('image_size', {})
    return {
        "building": data['building'],
        "floors": data['floors'],
        "start_node": data['start_node'],
        "image_width": img.get('width', 1545),
        "image_height": img.get('height', 913),
        "rooms_count": len(data['rooms'])
    }
# Раздача статических файлов (фронтенд Арсения)
app.mount("/", StaticFiles(directory="static", html=True), name="static")

if __name__ == "__main__":
    import uvicorn

    print("\n🚀 Запуск сервера на http://localhost:8001")
    print("📖 Документация: http://localhost:8001/docs")
    print("🏠 Главная: http://localhost:8001/")
    print("🚪 Аудитории 5 корпуса: http://localhost:8001/api/corp5/rooms")
    print("🗺️ Маршрут в 5 корпусе: http://localhost:8001/api/corp5/route/5401")
    print("🚪 Аудитории 6 корпуса: http://localhost:8001/api/corp6/rooms")
    print("🗺️ Маршрут в 6 корпусе: http://localhost:8001/api/corp6/route/6101\n")
    uvicorn.run(app, host="0.0.0.0", port=8001)
