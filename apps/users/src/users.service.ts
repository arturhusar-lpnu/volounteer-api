import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';
import { Role } from './entities/role.entity';
import { USER_ROLES } from '@app/common/constants/enums';
import {
  CreateUserDto,
  UserDto,
  UpdateUserDto,
  DeleteUserDto,
} from '@app/common/dto/users';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    @InjectRepository(Role)
    private readonly roleRepository: Repository<Role>,
  ) {}

  async findOne(id: string): Promise<User> {
    const user = await this.userRepository.findOne({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async create(createUserDto: CreateUserDto): Promise<UserDto> {
    const newUser = this.userRepository.create(createUserDto);
    const res = await this.userRepository.save(newUser);

    // Assign default GUEST role if not present
    let guestRole = await this.roleRepository.findOne({
      where: { name: USER_ROLES.GUEST },
    });

    if (!guestRole) {
      guestRole = this.roleRepository.create({ name: USER_ROLES.GUEST });
      guestRole = await this.roleRepository.save(guestRole);
    }

    res.roles = [guestRole];
    await this.userRepository.save(res);

    return { ...res, roles: res.roles.map((role) => role.name) };
  }

  async findAll(): Promise<User[]> {
    return await this.userRepository.find({ relations: ['roles'] });
  }

  async findByEmail(email: string): Promise<User> {
    const user = await this.userRepository.findOne({
      where: { email },
      relations: ['roles'],
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateOne(updateUserDto: UpdateUserDto): Promise<User> {
    const { id, ...rest } = updateUserDto;

    const entity = await this.userRepository.preload({ id, ...rest });
    if (!entity) throw new NotFoundException('User not found');

    return await this.userRepository.save(entity);
  }

  async remove(deleteUserDto: DeleteUserDto): Promise<void> {
    const { id, email } = deleteUserDto;

    if (!id && !email) {
      throw new BadRequestException('Either id or email must be provided');
    }

    const user = await this.userRepository.findOne({
      where: id ? { id } : { email },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    user.active = false;

    await this.userRepository.save(user);
  }
}
