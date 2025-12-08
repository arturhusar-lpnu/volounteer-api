import { CreateUserDto } from '@app/common/dto/users';
import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { User } from 'apps/users/src/entities';
import { Repository } from 'typeorm';

@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    @InjectRepository(User) private usersRepository: Repository<User>,
  ) {}

  async create(dto: CreateUserDto): Promise<User> {
    const user = this.usersRepository.create(dto);
    return this.usersRepository.save(user);
  }

  async findAll(): Promise<User[]> {
    return this.usersRepository.find({ relations: ['roles'] });
  }

  async findOne(id: string): Promise<User> {
    const user = await this.usersRepository.findOne({
      where: { id },
      relations: ['roles'],
    });
    if (!user) {
      throw new NotFoundException(`User with ID ${id} not found`);
    }
    return user;
  }

  async findByEmail(email: string): Promise<User> {
    this.logger.log('Searching');
    const user = await this.usersRepository.findOne({
      where: { email },
      relations: ['roles'],
    });
    if (!user) {
      this.logger.error('User not Found');
      throw new NotFoundException('User not found');
    }

    this.logger.log(`User Found ${JSON.stringify(user)}`);

    return user;
  }

  async update(id: string, updateDto: Partial<User>): Promise<User> {
    await this.usersRepository.update(id, updateDto);
    return this.findOne(id);
  }

  async delete(id: string): Promise<User> {
    const user = await this.findOne(id);
    user.active = false;
    return await this.usersRepository.save(user);
  }
}
