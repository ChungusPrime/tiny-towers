import * as Phaser from 'phaser';
import { Scene } from 'phaser';
import * as EasyStar from 'easystarjs';
import { UI } from './UI';
import Tower from '../objects/Tower';
import { TowerMapping } from '../utils';

export class Game extends Scene {

    public mapKey: string;
    public Base: Phaser.GameObjects.Sprite;
    private pathfinder = new EasyStar.js();
    private map: Phaser.Tilemaps.Tilemap;
    private EnemySpawns: Phaser.GameObjects.Sprite[] = [];
    private spawnDelta: number = 1000;
    private EnemyPool: Phaser.GameObjects.Group;
    private enemyPaths = new Map<Phaser.GameObjects.Sprite, { x: number; y: number }[]>();
    private enemyTree = new Phaser.Structs.RTree();
    private readonly enemySpeed = 120;
    public Towers: Tower[] = [];
    public buyMode: boolean = false;
    public placeholder: Phaser.GameObjects.Rectangle;
    public Cash = 100;
    public Lives = 3;
    public UI: UI;
    public currentTowerType: string | null = null;
    private objectSpriteMap: { [key: string]: number } = { 'Base': 182, 'Spawn': 22 };

    constructor () {
        super('Game');
    }

    init (data: { mapKey?: string }) {
        this.mapKey = data.mapKey ?? 'map1';
        this.pathfinder = new EasyStar.js();
        this.EnemySpawns = [];
        this.enemyPaths.clear();
        this.enemyTree.clear();
        this.Towers = [];
        this.spawnDelta = 1000;
        this.buyMode = false;
        this.currentTowerType = null;
        this.Cash = 100;
        this.Lives = 3;
    }

    gameOver() {
        this.scene.pause();
        this.UI.gameOver();
    }

    create () {

        this.map = this.make.tilemap({ key: this.mapKey });
        let tileset = this.map.addTilesetImage('towerDefense_tilesheet', 'tilesheet');

        if ( !tileset ) return console.error('Tileset not found!');

        this.map.createLayer('Ground', tileset, 0, 0);
        this.map.createLayer('Ground_Overlay', tileset, 0, 0);
        this.map.createLayer('Collision', tileset, 0, 0).setVisible(false);

        this.map.objects.forEach((objectLayer) => {
            if ( objectLayer.name !== 'Buildings' ) return;
            objectLayer.objects.forEach((object) => {
                if ( object.x && object.y ) {
                    let instance = this.physics.add.sprite(object.x, object.y, 'tilesheet', this.objectSpriteMap[object.type]).setOrigin(0, 1);
                    if ( object.type === 'Base' ) {
                        this.Base = instance;
                    } else if ( object.type === 'Spawn' ) {
                        this.EnemySpawns.push(instance);
                    }
                }
            });
        });

        const collisionLayer = this.map.getLayer('Collision');

        if (!collisionLayer) return console.error('Collision layer not found');

        const grid = collisionLayer.data.map((row) => row.map((tile) => tile.index === -1 ? 0 : 1));

        this.pathfinder.setGrid(grid);
        this.pathfinder.setAcceptableTiles([0]);

        this.EnemyPool = this.physics.add.group({
            maxSize: 50,
            runChildUpdate: true
        });

        this.EnemyPool.createMultiple({
            key: 'tilesheet',
            frame: 245,
            active: false,
            visible: false,
            quantity: 50
        });

        this.placeholder = this.add.rectangle(0, 0, 64, 64, 0x00ff00, 0.5).setOrigin(0, 0).setVisible(false);
        this.input.on('pointerdown', this.confirmTowerPlacement, this);

        this.EnemySpawns.forEach(spawn => {
            this.CalculatePathToBase(spawn);
        });

        this.pathfinder.calculate();

        this.scene.launch('UI');
        this.UI = this.scene.get('UI') as UI;

    }

    loseLife() {
        this.Lives--;
        this.UI.events.emit('updateLives', this.Lives);
        if (this.Lives <= 0) this.gameOver();
    }

    spendCash( amount: number ) {
        this.Cash -= amount;
        this.UI.events.emit('updateCash', this.Cash);
    }

    addCash( amount: number ) {
        this.Cash += amount;
        this.UI.events.emit('updateCash', this.Cash);
    }

    activateBuyMode(towerType: string) {
        this.buyMode = true;
        this.placeholder.setVisible(true);
        this.currentTowerType = towerType;
    }

    disableBuyMode() {
        this.buyMode = false;
        this.placeholder.setVisible(false);
        this.currentTowerType = null;
    }

    spawnEnemy () {

        let spawnPoint = Phaser.Math.RND.pick(this.EnemySpawns);
        if ( !spawnPoint ) return console.error('No spawn points available');

        let enemy = this.EnemyPool.getFirstDead(true);
        if ( !enemy ) return console.error('No available enemies in the pool');

        const spawnPosition = spawnPoint.getCenter();
        enemy.setPosition(spawnPosition.x, spawnPosition.y).setActive(true).setVisible(true);
        enemy.setData('health', 30);
        const body = enemy.body as Phaser.Physics.Arcade.Body | null;
        if (body) {
            body.reset(spawnPosition.x, spawnPosition.y);
            body.setEnable(true);
        }

        const spawnPath = spawnPoint.getData('path') as { x: number; y: number }[] | undefined;
        this.enemyPaths.set(enemy, spawnPath ? spawnPath.slice() : []);
    }

    recycleEnemy(enemy: Phaser.GameObjects.Sprite) {
        this.EnemyPool.killAndHide(enemy);
        const body = enemy.body as Phaser.Physics.Arcade.Body | null;
        body?.stop();
        if (body) {
            body.setEnable(false);
        }
        this.enemyPaths.delete(enemy);
    }

    update(_time: number, delta: number) {
        
        this.spawnDelta -= delta;
        if ( this.spawnDelta <= 0 ) {
            this.spawnDelta = 1000;
            this.spawnEnemy();
        }
        
        this.MoveEnemies(delta);

        const activeUnits = this.EnemyPool.getChildren().filter((child) => (child as Phaser.GameObjects.Sprite).active) as Phaser.GameObjects.Sprite[];
        this.enemyTree.clear().load(activeUnits.map((unit) => {
            const center = unit.getCenter();
            return { left: center.x, top: center.y, right: center.x, bottom: center.y, unit };
        }));

        this.Towers.forEach(tower => {
            const towerCenter = tower.getCenter();
            const rangeCircle = tower.radius.setTo(towerCenter.x, towerCenter.y, tower.range);
            if ( tower.target == null ) {
                const potentialTargets = this.enemyTree.search({ minX: rangeCircle.left, minY: rangeCircle.top, maxX: rangeCircle.right, maxY: rangeCircle.bottom })
                    .map(item => item.unit as Phaser.GameObjects.Sprite)
                    .filter(unit => Phaser.Geom.Circle.ContainsPoint(rangeCircle, unit.getCenter()));
                if ( potentialTargets.length > 0 ) {
                    tower.target = potentialTargets[0];
                }
            }
            tower.update(_time, delta);
        });

        // get mouse position and convert to tile coordinates
        if (this.buyMode) {
            const pointer = this.input.activePointer;
            const worldPoint = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
            const tile = this.map.getTileAtWorldXY(worldPoint.x, worldPoint.y, false, this.cameras.main, 'Collision');
            if ( tile ) {
                this.placeholder.setVisible(true);
                this.placeholder.setPosition(tile.getLeft(), tile.getTop());
            }
        }

    }

    private confirmTowerPlacement() {
        if (!this.buyMode || this.Cash < TowerMapping[this.currentTowerType!].cost) return;
        const pointer = this.input.activePointer;
        const worldPoint = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
        const tile = this.map.getTileAtWorldXY(worldPoint.x, worldPoint.y, false, this.cameras.main, 'Collision');
        if ( tile ) {
            this.Towers.push(new Tower(this, tile.getCenterX(), tile.getCenterY(), this.currentTowerType!));
            this.spendCash(TowerMapping[this.currentTowerType!].cost);
            this.disableBuyMode();
        }
    }

    private handleEnemyReachedBase(enemy: Phaser.GameObjects.Sprite) {
        if (!enemy.active) return;
        this.recycleEnemy(enemy);
        this.loseLife();
    }

    CalculatePathToBase(spawn: Phaser.GameObjects.Sprite) {
        if (!this.Base) return console.error('Base not found');
        const enemyPosition = spawn.getCenter();
        const basePosition = this.Base.getCenter();
        const startX = this.map.worldToTileX(enemyPosition.x);
        const startY = this.map.worldToTileY(enemyPosition.y);
        const endX = this.map.worldToTileX(basePosition.x);
        const endY = this.map.worldToTileY(basePosition.y);
        if (startX === null || startY === null || endX === null || endY === null) return console.warn('Enemy or base is outside the tilemap.');
        this.pathfinder.findPath(startX, startY, endX, endY, (path) => {
            if (path === null ) return console.warn('Path was not found.');
            spawn.setData('path', path.slice(1));
        });
    }

    private MoveEnemies(delta: number) {
        this.EnemyPool.getChildren().forEach((child) => {
            const enemy = child as Phaser.GameObjects.Sprite;
            const path = this.enemyPaths.get(enemy);
            const body = enemy.body as Phaser.Physics.Arcade.Body | null;

            if (!enemy.active || !path || path.length === 0) {
                body?.stop();
                return;
            }

            const nextPoint = path[0];
            const targetX = this.map.tileToWorldX(nextPoint.x)! + this.map.tileWidth / 2;
            const targetY = this.map.tileToWorldY(nextPoint.y)! + this.map.tileHeight / 2;
            const distance = Phaser.Math.Distance.Between(enemy.x, enemy.y, targetX, targetY);
            const movement = this.enemySpeed * delta / 1000;

            if (distance <= movement) {
                enemy.setPosition(targetX, targetY);
                body?.updateFromGameObject();
                body?.stop();
                path.shift();
                if (path.length === 0) {
                    this.handleEnemyReachedBase(enemy);
                }
                return;
            }

            this.physics.moveTo(enemy, targetX, targetY, this.enemySpeed);
        });
    }

}
