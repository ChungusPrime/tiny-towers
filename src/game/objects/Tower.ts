import * as Phaser from 'phaser';
import { Game } from '../scenes/Game';
import { TowerMapping } from '../utils';

export default class Tower extends Phaser.GameObjects.Sprite {

    public scene: Game;
    public type: string;
    public attachment: Phaser.GameObjects.Sprite | null = null;
    public radius: Phaser.Geom.Circle;
    public radius_graphics: Phaser.GameObjects.Graphics;
    public target: Phaser.GameObjects.Sprite | null = null;
    public range: number = 256;
    public shootDelta: number = 0;
    public damage: number = 10;
    private readonly attachmentRotationOffset = Phaser.Math.DegToRad(90);

    constructor(scene: Game, x: number, y: number, type: string) {
        super(scene, x, y, "tilesheet", 180);
        this.scene = scene;
        this.type = type;
        this.range = TowerMapping[this.type].range;
        this.damage = TowerMapping[this.type].damage;
        this.shootDelta = TowerMapping[this.type].cooldown;
        this.attachment = scene.add.sprite(this.getCenter().x, this.getCenter().y, "tilesheet", TowerMapping[this.type].sprite).setOrigin(0.5, 0.5).setDepth(this.depth + 1);
        this.radius = new Phaser.Geom.Circle(x, y, this.range);
        this.radius_graphics = scene.add.graphics().setDepth(this.depth - 1);
        this.setOrigin(0.5, 0.5);
        scene.add.existing(this);
    }

    update (_time: number, delta: number) {
        const center = this.getCenter();
        this.radius.setTo(center.x, center.y, this.range);
        this.radius_graphics.clear();
        this.radius_graphics.fillStyle(0x0088ff, 0.18);
        this.radius_graphics.fillCircle(center.x, center.y, this.range);
        this.radius_graphics.lineStyle(3, 0x00aaff, 0.9);
        this.radius_graphics.strokeCircle(center.x, center.y, this.range);
        this.shootDelta -= delta;

        if ( this.target && (!this.target.active || !Phaser.Geom.Circle.ContainsPoint(this.radius, this.target.getCenter())) ) {
            this.target = null;
        }

        if ( this.target ) {
            const targetCenter = this.target.getCenter();
            const targetAngle = Phaser.Math.Angle.Between(this.x, this.y, targetCenter.x, targetCenter.y);
            this.attachment?.setRotation(targetAngle + this.attachmentRotationOffset);
        }

        if ( this.shootDelta <= 0 && this.target ) {
            this.shootDelta = TowerMapping[this.type].cooldown;
            console.log(`Tower at (${this.x}, ${this.y}) shooting at target at (${this.target.x}, ${this.target.y})`);

            let health = this.target.getData('health') as number;
            health -= this.damage;
            this.target.setData('health', health);

            if ( health <= 0 ) {
                console.log(`Target at (${this.target.x}, ${this.target.y}) destroyed`);
                this.scene.addCash(25);
                this.scene.recycleEnemy(this.target);
            }
            
            this.target = null;
        }
    }

}